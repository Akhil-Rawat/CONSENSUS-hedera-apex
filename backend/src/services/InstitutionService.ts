// ============================================================================
// CONSENSUS — Institution Service
// Manages institution registration and lifecycle.
// Each institution gets a dedicated HCS topic for their computation receipts.
// ============================================================================

import { v4 as uuidv4 } from "uuid";
import {
  Institution,
  IntegrityScore,
  HCSMessage,
  HCSMessageType,
} from "../types";
import { HCSClient } from "../hedera/HCSClient";
import { EncryptionService } from "../crypto/EncryptionService";
import {
  saveInstitution,
  getInstitution,
  getAllInstitutions,
  saveIntegrityScore,
} from "../models/store";

export class InstitutionService {
  private hcsClient: HCSClient;

  constructor(hcsClient: HCSClient) {
    this.hcsClient = hcsClient;
  }

  // ---------------------------------------------------------------------------
  // Register a new institution in the CONSENSUS protocol
  // Creates a dedicated HCS topic and generates cryptographic keys
  // ---------------------------------------------------------------------------
  async register(params: {
    institutionId?: string;
    name: string;
    hcsTopicId?: string;
  }): Promise<Institution> {
    const institutionId = params.institutionId || uuidv4();

    // Generate keys for this institution
    const keys = EncryptionService.generateKeyPair();

    // Create dedicated HCS topic (or use provided one)
    const hcsTopicId =
      params.hcsTopicId ||
      (await this.hcsClient.createInstitutionTopic(params.name));

    // Initial integrity score (perfect — no history yet)
    const integrityScore: IntegrityScore = {
      institutionId,
      score: 10000,
      scoreLabel: "EXCELLENT",
      totalRecords: 0,
      matchedAlgorithmVersion: 0,
      tamperedAttempts: 0,
      lastCalculated: Date.now(),
      breakdown: {
        preCommitCompliance: 100,
        algorithmVersionStability: 100,
        revealConsistency: 100,
        timeliness: 100,
      },
    };

    const institution: Institution = {
      institutionId,
      name: params.name,
      hcsTopicId,
      hederaAccountId: this.hcsClient.isDemoMode ? "0.0.demo" : "operator",
      publicKey: keys.publicKey,
      regulatorPublicKey: keys.encryptionKey, // In demo: same key for simplicity
      integrityScore,
      registeredAt: Date.now(),
      totalComputations: 0,
      verifiedComputations: 0,
    };

    // Save locally
    saveInstitution(institution);
    saveIntegrityScore(integrityScore);

    // Announce on HCS
    const hcsMessage: HCSMessage = {
      messageType: HCSMessageType.INSTITUTION_REGISTERED,
      recordId: institutionId,
      institutionId,
      payload: {
        name: params.name,
        hcsTopicId,
        publicKey: keys.publicKey.slice(0, 32) + "...", // truncated for HCS size limit
        registeredAt: Date.now(),
      },
      signature: "genesis", // first message — no prior signature
      timestamp: Date.now(),
    };

    try {
      await this.hcsClient.publishMessage(hcsTopicId, hcsMessage);
    } catch (err) {
      console.warn(`Warning: Could not publish registration to HCS: ${err}`);
    }

    return institution;
  }

  // ---------------------------------------------------------------------------
  // Get institution by ID
  // ---------------------------------------------------------------------------
  getInstitution(institutionId: string): Institution | undefined {
    return getInstitution(institutionId);
  }

  // ---------------------------------------------------------------------------
  // Get all registered institutions
  // ---------------------------------------------------------------------------
  getAllInstitutions(): Institution[] {
    return getAllInstitutions();
  }

  // ---------------------------------------------------------------------------
  // Update institution stats
  // ---------------------------------------------------------------------------
  updateStats(institutionId: string, updates: Partial<Institution>): void {
    const inst = getInstitution(institutionId);
    if (inst) {
      Object.assign(inst, updates, { updatedAt: Date.now() });
      saveInstitution(inst);
    }
  }
}
