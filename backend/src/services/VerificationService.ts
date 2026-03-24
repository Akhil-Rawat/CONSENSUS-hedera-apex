// ============================================================================
// CONSENSUS — Verification Service
// The core B2B verification flow. This is what Bank B calls.
//
// Bank B provides an HCS sequence number and institution ID.
// CONSENSUS proves the record is authentic by:
// 1. Fetching the message from HCS mirror node
// 2. Finding the linked pre-execution commitment
// 3. Verifying temporal integrity (pre-commit before execution)
// 4. Verifying input commitment consistency
// 5. Verifying institution signature
//
// The result is a human-readable VerificationResult that a compliance
// officer can understand and act on.
//
// "This is not CONSENSUS telling you the record is valid —
//  this is Hedera consensus proving it."
// ============================================================================

import {
  VerificationResult,
  HCSMessageType,
  AuditReport,
  HCSMessage,
} from "../types";
import { HCSClient } from "../hedera/HCSClient";
import { HederaMirror } from "../hedera/HederaMirror";
import { InstitutionService } from "./InstitutionService";

export class VerificationService {
  private hcsClient: HCSClient;
  private mirrorClient: HederaMirror;
  private institutionService: InstitutionService;

  constructor(
    hcsClient: HCSClient,
    mirrorClient: HederaMirror,
    institutionService: InstitutionService,
  ) {
    this.hcsClient = hcsClient;
    this.mirrorClient = mirrorClient;
    this.institutionService = institutionService;
  }

  // ---------------------------------------------------------------------------
  // Main verification entry point
  // Input: institution ID + HCS sequence number
  // Output: full VerificationResult with human-readable explanation
  //
  // This is the function Bank B calls. It takes under 5 seconds.
  // Without CONSENSUS, this verification takes 3 weeks of due diligence.
  // ---------------------------------------------------------------------------
  async verifyBySequenceNumber(
    institutionId: string,
    hcsSequence: string,
  ): Promise<VerificationResult> {
    const institution = this.institutionService.getInstitution(institutionId);
    if (!institution) {
      return this.notFoundResult(
        hcsSequence,
        "Institution not registered in CONSENSUS protocol.",
      );
    }

    // Fetch message from HCS
    const {
      message,
      consensusTimestamp,
      verified: signatureValid,
    } = await this.hcsClient.verifyBySequenceNumber(
      institution.hcsTopicId,
      hcsSequence,
    );

    if (!message) {
      return this.notFoundResult(
        hcsSequence,
        `No message found at sequence ${hcsSequence} for ${institution.name}.`,
      );
    }

    // If this is a pre-execution commitment (not a completed result)
    if (message.messageType === HCSMessageType.PRE_EXECUTION_COMMITMENT) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "INCOMPLETE",
        integrityMessage:
          "This sequence number points to a pre-execution commitment, not a completed result. " +
          "The computation may still be pending execution. Check the corresponding post-anchor sequence number.",
      };
    }

    // Must be a POST_EXECUTION_ANCHOR for full verification
    if (message.messageType !== HCSMessageType.POST_EXECUTION_ANCHOR) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "INCOMPLETE",
        integrityMessage: `This message is of type ${message.messageType}, not a computation anchor.`,
      };
    }

    // ---------------------------------------------------------------------------
    // VERIFICATION CHAIN
    // ---------------------------------------------------------------------------

    // Step 1: Verify pre-commitment exists
    const preCommitSequence = message.payload.preCommitSequence;
    if (!preCommitSequence) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "TAMPERED",
        integrityMessage:
          "This post-anchor does not reference a pre-execution commitment. " +
          "A valid computation receipt must have both phases.",
      };
    }

    const { message: preCommitMessage } =
      await this.hcsClient.verifyBySequenceNumber(
        institution.hcsTopicId,
        preCommitSequence,
      );

    if (!preCommitMessage) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "TAMPERED",
        integrityMessage:
          "The pre-execution commitment referenced by this record (sequence " +
          `${preCommitSequence}) does not exist on HCS. This record cannot be trusted.`,
      };
    }

    // Step 2: Verify temporal integrity
    // The pre-commitment must be timestamped BEFORE the execution.
    // This is the core proof that the institution committed before knowing the result.
    const preCommitTime = Number(preCommitMessage.payload.preCommitTimestamp);
    const executionTime = Number(message.payload.executedAt);

    if (preCommitTime >= executionTime) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "TAMPERED",
        integrityMessage:
          "TEMPORAL INTEGRITY VIOLATION: The pre-execution commitment is timestamped AFTER " +
          "the execution. This indicates the institution may have computed the result first " +
          "and backdated the commitment. Pre-commit time: " +
          new Date(preCommitTime).toISOString() +
          ", Execution time: " +
          new Date(executionTime).toISOString(),
      };
    }

    // Step 3: Verify signature
    if (!signatureValid) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "TAMPERED",
        integrityMessage:
          "The institution signature on this record is invalid. " +
          "The message may have been altered after publication.",
      };
    }

    // Step 4: Verify input commitment consistency
    // The input commitment in the post-anchor must match the pre-commitment
    if (
      message.payload.inputCommitment !==
      preCommitMessage.payload.inputCommitment
    ) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "TAMPERED",
        integrityMessage:
          "INPUT COMMITMENT MISMATCH: The input commitment in the post-anchor does not match " +
          "the pre-execution commitment. The inputs may have been changed between commitment " +
          "and execution. Pre-commit hash: " +
          preCommitMessage.payload.inputCommitment.slice(0, 16) +
          "... Post-anchor hash: " +
          message.payload.inputCommitment.slice(0, 16) +
          "...",
      };
    }

    // Step 5: Verify algorithm hash consistency
    if (
      message.payload.algorithmHash !== preCommitMessage.payload.algorithmHash
    ) {
      return {
        ...this.buildBaseResult(
          message,
          consensusTimestamp,
          institution.name,
          institution.hcsTopicId,
        ),
        integrityStatus: "TAMPERED",
        integrityMessage:
          "ALGORITHM HASH MISMATCH: The algorithm hash changed between commitment and execution. " +
          "The institution may have used a different algorithm version than declared.",
      };
    }

    // ---------------------------------------------------------------------------
    // ALL CHECKS PASSED — VERIFIED
    // ---------------------------------------------------------------------------

    const preCommitDate = new Date(preCommitTime).toISOString();
    const executionDate = new Date(executionTime).toISOString();
    const leadTimeMs = executionTime - preCommitTime;
    const leadTimeSeconds = Math.round(leadTimeMs / 1000);

    return {
      recordId: message.recordId,
      hcsSequence,
      hcsConsensusTimestamp: consensusTimestamp,
      institutionName: institution.name,
      computationType:
        message.payload.computationType ||
        preCommitMessage.payload.computationType,
      algorithmVersion: preCommitMessage.payload.algorithmVersion,
      algorithmHash: preCommitMessage.payload.algorithmHash,
      resultSummary: message.payload.resultSummary,
      preCommitTimestamp: preCommitDate,
      postAnchorTimestamp: executionDate,
      integrityStatus: "VERIFIED",
      integrityMessage:
        `This computation was committed at ${preCommitDate} (before execution), ` +
        `executed ${leadTimeSeconds} seconds later at ${executionDate}, and anchored on Hedera HCS. ` +
        `The institution signature is valid. The input commitment is consistent across both records. ` +
        `The algorithm hash matches the declared version (${preCommitMessage.payload.algorithmVersion}). ` +
        `This receipt has NOT been altered since timestamping. Verified by Hedera consensus.`,
      hederaExplorerUrl: this.mirrorClient.getExplorerUrl(
        institution.hcsTopicId,
        hcsSequence,
      ),
      verifiedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // Batch verification for audit reports
  // Verifies all records in a time period for regulatory submission.
  // ---------------------------------------------------------------------------
  async verifyAuditPeriod(
    institutionId: string,
    fromDate: Date,
    toDate: Date,
  ): Promise<AuditReport> {
    const institution = this.institutionService.getInstitution(institutionId);
    if (!institution) {
      throw new Error(`Institution not found: ${institutionId}`);
    }

    // Get all HCS messages in the period
    const messages = await this.hcsClient.getTopicHistory(
      institution.hcsTopicId,
      fromDate.toISOString(),
      toDate.toISOString(),
    );

    const preCommits = messages.filter(
      (m) => m.messageType === HCSMessageType.PRE_EXECUTION_COMMITMENT,
    );
    const postAnchors = messages.filter(
      (m) => m.messageType === HCSMessageType.POST_EXECUTION_ANCHOR,
    );

    let verified = 0;
    let tamperAttempts = 0;
    const flaggedRecords: AuditReport["records"] = [];

    // Verify each post-anchor against its pre-commit
    for (const anchor of postAnchors) {
      const preCommitSeq = anchor.payload.preCommitSequence;
      const preCommit = preCommits.find((pc) => {
        // Match by recordId
        return pc.recordId === anchor.recordId;
      });

      if (!preCommit) {
        tamperAttempts++;
        flaggedRecords.push({
          hcsSequence: anchor.payload.postAnchorHCSSequence || "unknown",
          computationType: anchor.payload.computationType || "unknown",
          status: "TAMPERED",
          flag: "No matching pre-execution commitment found",
        });
        continue;
      }

      // Check temporal integrity
      const preTime = Number(preCommit.payload.preCommitTimestamp);
      const execTime = Number(anchor.payload.executedAt);

      if (preTime >= execTime) {
        tamperAttempts++;
        flaggedRecords.push({
          hcsSequence: preCommitSeq || "unknown",
          computationType: anchor.payload.computationType || "unknown",
          status: "TAMPERED",
          flag: "Pre-commit timestamp is after execution (possible backdating)",
        });
        continue;
      }

      // Check input commitment match
      if (
        anchor.payload.inputCommitment !== preCommit.payload.inputCommitment
      ) {
        tamperAttempts++;
        flaggedRecords.push({
          hcsSequence: preCommitSeq || "unknown",
          computationType: anchor.payload.computationType || "unknown",
          status: "TAMPERED",
          flag: "Input commitment mismatch between pre-commit and post-anchor",
        });
        continue;
      }

      verified++;
    }

    // Count algorithm version changes
    const versions = new Set(
      preCommits.map((pc) => pc.payload.algorithmVersion),
    );

    // Average lead time
    let totalLeadTime = 0;
    let leadTimeCount = 0;
    for (const anchor of postAnchors) {
      const preCommit = preCommits.find(
        (pc) => pc.recordId === anchor.recordId,
      );
      if (preCommit) {
        totalLeadTime +=
          Number(anchor.payload.executedAt) -
          Number(preCommit.payload.preCommitTimestamp);
        leadTimeCount++;
      }
    }
    const avgLeadTime =
      leadTimeCount > 0 ? Math.round(totalLeadTime / leadTimeCount) : 0;

    const total = postAnchors.length;
    const integrityScore = Math.round((verified / Math.max(total, 1)) * 10000);

    return {
      institutionId,
      institutionName: institution.name,
      periodStart: fromDate.toISOString(),
      periodEnd: toDate.toISOString(),
      totalComputations: total,
      verifiedComputations: verified,
      tamperAttempts,
      algorithmVersionChanges: Math.max(versions.size - 1, 0),
      averagePreCommitLeadTime: avgLeadTime,
      integrityScore,
      records: flaggedRecords,
      auditorNote: this.generateAuditorNote(verified, total, tamperAttempts),
      generatedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // Generate human-readable auditor note
  // ---------------------------------------------------------------------------
  private generateAuditorNote(
    verified: number,
    total: number,
    tampered: number,
  ): string {
    if (total === 0) {
      return "No computation records found in the specified period.";
    }

    const pct = Math.round((verified / total) * 100);

    if (tampered === 0) {
      return (
        `All ${total} computation records in this period passed integrity verification. ` +
        `${pct}% of records have complete pre-commit → execution → post-anchor chains. ` +
        `No tamper attempts detected. This institution demonstrates full compliance ` +
        `with the CONSENSUS verifiable computation protocol.`
      );
    }

    return (
      `${verified} of ${total} computation records passed integrity verification (${pct}%). ` +
      `${tampered} record(s) flagged for review — see detailed findings above. ` +
      `Flagged records require manual inspection by the audit team.`
    );
  }

  // ---------------------------------------------------------------------------
  // Helper: build base verification result
  // ---------------------------------------------------------------------------
  private buildBaseResult(
    message: HCSMessage,
    consensusTimestamp: string,
    institutionName: string,
    topicId: string,
  ): VerificationResult {
    return {
      recordId: message.recordId,
      hcsSequence: "",
      hcsConsensusTimestamp: consensusTimestamp,
      institutionName,
      computationType: message.payload.computationType || "",
      algorithmVersion: message.payload.algorithmVersion || "",
      algorithmHash: message.payload.algorithmHash || "",
      resultSummary: message.payload.resultSummary || "",
      preCommitTimestamp: "",
      postAnchorTimestamp: "",
      integrityStatus: "NOT_FOUND",
      integrityMessage: "",
      hederaExplorerUrl: this.mirrorClient.getExplorerUrl(topicId),
      verifiedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // Helper: not found result
  // ---------------------------------------------------------------------------
  private notFoundResult(
    hcsSequence: string,
    message: string,
  ): VerificationResult {
    return {
      recordId: "",
      hcsSequence,
      hcsConsensusTimestamp: "",
      institutionName: "",
      computationType: "",
      algorithmVersion: "",
      algorithmHash: "",
      resultSummary: "",
      preCommitTimestamp: "",
      postAnchorTimestamp: "",
      integrityStatus: "NOT_FOUND",
      integrityMessage: message,
      hederaExplorerUrl: "",
      verifiedAt: new Date().toISOString(),
    };
  }
}
