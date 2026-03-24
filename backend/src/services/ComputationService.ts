// ============================================================================
// CONSENSUS — Computation Service
// Implements the full two-phase commitment lifecycle:
//
// Phase 1: PRE-EXECUTION COMMITMENT
//   Institution commits to inputs BEFORE running the computation.
//   The commitment (SHA3-256 of encrypted inputs) is published to HCS.
//   HCS gives it a deterministic timestamp — proving commitment existed
//   before the institution knew the result.
//
// Phase 2: POST-EXECUTION ANCHORING
//   After running the computation, the institution anchors the result.
//   The result hash is published to HCS with a back-pointer to the
//   pre-commitment sequence number. This links the two phases.
//
// This two-phase design is what makes CONSENSUS meaningful infrastructure,
// not just another logging tool. The pre-commit timestamp PROVES the
// institution couldn't have fabricated the inputs after seeing the result.
// ============================================================================

import { v4 as uuidv4 } from "uuid";
import {
  ComputationRecord,
  ComputationType,
  RecordStatus,
  HCSMessage,
  HCSMessageType,
  PreCommitParams,
  PostAnchorParams,
} from "../types";
import { HCSClient } from "../hedera/HCSClient";
import { InstitutionService } from "./InstitutionService";
import { CommitmentEngine } from "../crypto/CommitmentEngine";
import { EncryptionService } from "../crypto/EncryptionService";
import {
  saveRecord,
  getRecord,
  getRecordsByInstitution,
  storeEncryptedInputs,
  storeEncryptedResult,
  getAllRecords,
  getRecordCount,
} from "../models/store";

export class ComputationService {
  private hcsClient: HCSClient;
  private institutionService: InstitutionService;

  constructor(hcsClient: HCSClient, institutionService: InstitutionService) {
    this.hcsClient = hcsClient;
    this.institutionService = institutionService;
  }

  // ---------------------------------------------------------------------------
  // PHASE 1: Pre-Execution Commitment
  // Called BEFORE running the computation.
  // This is the critical step that makes CONSENSUS meaningful:
  // the commitment is timestamped BEFORE the institution knows the result.
  // ---------------------------------------------------------------------------
  async commitPreExecution(
    params: PreCommitParams,
  ): Promise<ComputationRecord> {
    const institution = this.institutionService.getInstitution(
      params.institutionId,
    );
    if (!institution) {
      throw new Error(`Institution not found: ${params.institutionId}`);
    }

    const recordId = uuidv4();

    // Encrypt inputs — institution never reveals raw inputs to HCS
    const inputsJson = JSON.stringify(params.inputs);
    const encryptedInputs = EncryptionService.encrypt(
      inputsJson,
      institution.regulatorPublicKey,
    );

    // Compute commitment: SHA3-256 of encrypted inputs
    const inputCommitment =
      CommitmentEngine.computeInputCommitment(encryptedInputs);

    // Hash the algorithm code + version (binds exact code to version label)
    const algorithmHash = CommitmentEngine.computeAlgorithmHash(
      params.algorithmCode,
      params.algorithmVersion,
    );

    const preCommitTimestamp = Date.now();

    // Build the HCS message
    // IMPORTANT: This message contains NO customer data.
    // Only commitments (hashes) of encrypted data.
    // HCS is a timestamping layer, not a data storage layer.
    const hcsMessage: HCSMessage = {
      messageType: HCSMessageType.PRE_EXECUTION_COMMITMENT,
      recordId,
      institutionId: params.institutionId,
      payload: {
        computationType: params.computationType,
        inputCommitment,
        algorithmHash,
        algorithmVersion: params.algorithmVersion,
        preCommitTimestamp,
      },
      signature: this.generateSignature(params.institutionId, {
        recordId,
        inputCommitment,
        algorithmHash,
      }),
      timestamp: preCommitTimestamp,
    };

    // Publish to HCS — this creates the tamper-evident anchor
    const { sequenceNumber, consensusTimestamp } =
      await this.hcsClient.publishMessage(institution.hcsTopicId, hcsMessage);

    // Build the computation record
    const record: ComputationRecord = {
      recordId,
      institutionId: params.institutionId,
      computationType: params.computationType,
      inputCommitment,
      algorithmHash,
      algorithmVersion: params.algorithmVersion,
      preCommitTimestamp,
      preCommitHCSSequence: sequenceNumber,
      preCommitHCSConsensusTimestamp: consensusTimestamp,
      resultHash: "",
      executionDurationMs: 0,
      executedAt: 0,
      postAnchorHCSSequence: "",
      postAnchorHCSConsensusTimestamp: "",
      status: RecordStatus.COMMITTED,
      integrityVerified: false,
      resultSummary: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Store record and encrypted inputs (for future disclosure)
    saveRecord(record);
    storeEncryptedInputs(recordId, encryptedInputs);

    // Update institution stats
    institution.totalComputations++;
    this.institutionService.updateStats(params.institutionId, {
      totalComputations: institution.totalComputations,
    });

    return record;
  }

  // ---------------------------------------------------------------------------
  // PHASE 2: Post-Execution Anchoring
  // Called AFTER running the computation.
  // Anchors the result commitment with a back-pointer to the pre-commit.
  // This creates the complete, verifiable receipt.
  // ---------------------------------------------------------------------------
  async anchorPostExecution(
    params: PostAnchorParams,
  ): Promise<ComputationRecord> {
    const record = getRecord(params.recordId);
    if (!record) {
      throw new Error(`Record not found: ${params.recordId}`);
    }

    if (record.status === RecordStatus.ANCHORED) {
      throw new Error(
        `Record ${params.recordId} is already anchored at HCS sequence ` +
          `${record.postAnchorHCSSequence}. Re-anchoring is not allowed — ` +
          `this would be a tamper attempt.`,
      );
    }

    const institution = this.institutionService.getInstitution(
      record.institutionId,
    );
    if (!institution) {
      throw new Error(`Institution not found: ${record.institutionId}`);
    }

    const executedAt = Date.now();

    // Encrypt and hash the result
    const resultJson = JSON.stringify(params.result);
    const encryptedResult = EncryptionService.encrypt(
      resultJson,
      institution.regulatorPublicKey,
    );
    const resultHash = CommitmentEngine.computeResultHash(encryptedResult);

    // Build the post-anchor HCS message
    const hcsMessage: HCSMessage = {
      messageType: HCSMessageType.POST_EXECUTION_ANCHOR,
      recordId: params.recordId,
      institutionId: record.institutionId,
      payload: {
        resultHash,
        resultSummary: params.resultSummary,
        executionDurationMs: params.executionDurationMs,
        executedAt,
        preCommitSequence: record.preCommitHCSSequence,
        inputCommitment: record.inputCommitment,
        algorithmHash: record.algorithmHash,
        algorithmVersion: record.algorithmVersion,
        computationType: record.computationType,
      },
      signature: this.generateSignature(record.institutionId, {
        recordId: params.recordId,
        resultHash,
        executedAt,
      }),
      timestamp: executedAt,
    };

    // Publish to HCS
    const { sequenceNumber, consensusTimestamp } =
      await this.hcsClient.publishMessage(institution.hcsTopicId, hcsMessage);

    // Update the record
    record.resultHash = resultHash;
    record.executionDurationMs = params.executionDurationMs;
    record.executedAt = executedAt;
    record.postAnchorHCSSequence = sequenceNumber;
    record.postAnchorHCSConsensusTimestamp = consensusTimestamp;
    record.status = RecordStatus.ANCHORED;
    record.resultSummary = params.resultSummary;
    record.regulatorEncryptedResult = encryptedResult;
    record.updatedAt = Date.now();

    saveRecord(record);
    storeEncryptedResult(params.recordId, encryptedResult);

    return record;
  }

  // ---------------------------------------------------------------------------
  // SELECTIVE DISCLOSURE — institution grants auditor access to specific record
  // The institution generates a disclosure key that allows decrypting
  // ONLY this specific record's inputs and result. The disclosure grant
  // is anchored on HCS so there's an audit trail of who was given access.
  // ---------------------------------------------------------------------------
  async grantAuditAccess(params: {
    recordId: string;
    requestingParty: string;
    requestingPartyPublicKey: string;
  }): Promise<{ disclosureKey: string; hcsAuditSequence: string }> {
    const record = getRecord(params.recordId);
    if (!record) {
      throw new Error(`Record not found: ${params.recordId}`);
    }

    const institution = this.institutionService.getInstitution(
      record.institutionId,
    );
    if (!institution) {
      throw new Error(`Institution not found: ${record.institutionId}`);
    }

    // Generate disclosure key for this specific record
    const disclosureKey = EncryptionService.generateDisclosureKey(
      params.recordId,
      institution.regulatorPublicKey,
      params.requestingPartyPublicKey,
    );

    // Anchor the disclosure grant on HCS (audit trail)
    const hcsMessage: HCSMessage = {
      messageType: HCSMessageType.SELECTIVE_DISCLOSURE,
      recordId: params.recordId,
      institutionId: record.institutionId,
      payload: {
        disclosureGrantedTo: params.requestingParty,
        recordType: record.computationType,
        disclosureTimestamp: Date.now(),
        // NOT the disclosure key — that's transmitted out of band
      },
      signature: this.generateSignature(record.institutionId, {
        recordId: params.recordId,
        requestingParty: params.requestingParty,
      }),
      timestamp: Date.now(),
    };

    const { sequenceNumber } = await this.hcsClient.publishMessage(
      institution.hcsTopicId,
      hcsMessage,
    );

    // Update record status
    record.status = RecordStatus.DISCLOSED;
    record.disclosureKey = disclosureKey;
    record.updatedAt = Date.now();
    saveRecord(record);

    return { disclosureKey, hcsAuditSequence: sequenceNumber };
  }

  // ---------------------------------------------------------------------------
  // Getters
  // ---------------------------------------------------------------------------

  getRecord(recordId: string): ComputationRecord | undefined {
    return getRecord(recordId);
  }

  getRecordsByInstitution(institutionId: string): ComputationRecord[] {
    return getRecordsByInstitution(institutionId);
  }

  getAllRecords(): ComputationRecord[] {
    return getAllRecords();
  }

  getRecordCount(): number {
    return getRecordCount();
  }

  // ---------------------------------------------------------------------------
  // Generate signature (simplified for demo)
  // In production: use institution's HSM-backed Ed25519 key
  // ---------------------------------------------------------------------------
  private generateSignature(
    institutionId: string,
    data: Record<string, any>,
  ): string {
    const institution = this.institutionService.getInstitution(institutionId);
    if (!institution) return "unsigned";

    // For demo: use a deterministic signature based on public key + data
    const payload = JSON.stringify(data);
    const { sha3_256 } = require("js-sha3");
    return sha3_256(institution.publicKey + "||" + payload);
  }
}
