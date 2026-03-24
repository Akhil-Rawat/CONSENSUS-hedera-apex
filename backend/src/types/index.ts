// ============================================================================
// CONSENSUS — Types & Data Models
// Verifiable Computation Receipts on Hedera Consensus Service
// ============================================================================
// Every interface here maps to a real institutional workflow:
// - Banks run computations (credit scoring, AML, risk models)
// - They commit inputs BEFORE execution → HCS timestamp proves commitment
// - They anchor results AFTER execution → HCS proves result was not altered
// - Counterparties and regulators verify via HCS sequence numbers
// ============================================================================

// ---------------------------------------------------------------------------
// ComputationRecord — The Central Data Structure
// Everything in CONSENSUS revolves around this record. The two-phase
// commitment (pre-commit → execute → post-anchor) is what makes this
// infrastructure meaningful, not just another logging tool.
// ---------------------------------------------------------------------------

export interface ComputationRecord {
  // Identity
  recordId: string; // UUID generated at commit time
  institutionId: string; // which institution ran this
  computationType: ComputationType;

  // Pre-Execution Commitment (Phase 1) — committed BEFORE knowing the result
  inputCommitment: string; // SHA3-256(encrypt(inputs, institutionKey))
  algorithmHash: string; // SHA3-256(algorithm_code + version_string)
  algorithmVersion: string; // human-readable: "credit_model_v2.3.1"
  preCommitTimestamp: number; // Unix ms when commitment was made
  preCommitHCSSequence: string; // HCS sequence number for pre-commit
  preCommitHCSConsensusTimestamp: string; // HCS consensus timestamp (authoritative)

  // Post-Execution Anchoring (Phase 2) — anchored AFTER computation
  resultHash: string; // SHA3-256(encrypt(result, institutionKey))
  executionDurationMs: number; // how long the computation took
  executedAt: number; // Unix ms of execution
  postAnchorHCSSequence: string; // HCS sequence number for result anchor
  postAnchorHCSConsensusTimestamp: string;

  // Selective Disclosure Support
  regulatorPublicKey?: string; // result encrypted to regulator's key
  regulatorEncryptedResult?: string; // encrypted payload for audit
  disclosureKey?: string; // set when institution grants access

  // Status
  status: RecordStatus;
  integrityVerified: boolean; // has this record been independently verified?

  // Summary (non-sensitive, always public — no customer PII)
  resultSummary: string; // e.g. "APPROVED" or "FLAGGED"
  confidenceScore?: number; // 0-100 model confidence, if applicable

  // Metadata
  createdAt: number;
  updatedAt: number;
}

export enum ComputationType {
  CREDIT_SCORE = "CREDIT_SCORE",
  AML_CHECK = "AML_CHECK",
  RISK_MODEL = "RISK_MODEL",
  COLLATERAL_VALUATION = "COLLATERAL_VALUATION",
  KYC_ASSESSMENT = "KYC_ASSESSMENT",
  CUSTOM = "CUSTOM",
}

export enum RecordStatus {
  PENDING_COMMIT = "PENDING_COMMIT", // inputs committed, not yet executed
  COMMITTED = "COMMITTED", // pre-execution commitment on HCS
  ANCHORED = "ANCHORED", // result anchored on HCS
  DISCLOSED = "DISCLOSED", // institution granted specific audit access
  DISPUTED = "DISPUTED", // third party disputed this record
}

// ---------------------------------------------------------------------------
// Institution — Registered entity in the CONSENSUS protocol
// ---------------------------------------------------------------------------

export interface Institution {
  institutionId: string;
  name: string; // e.g. "First National Bank"
  hcsTopicId: string; // dedicated HCS topic for this institution
  hederaAccountId: string; // Hedera account paying HCS fees
  publicKey: string; // Ed25519 public key for verifying signatures
  regulatorPublicKey: string; // for encrypting results to regulators
  integrityScore: IntegrityScore;
  registeredAt: number;
  totalComputations: number;
  verifiedComputations: number;
}

// ---------------------------------------------------------------------------
// IntegrityScore — The Killer Feature
// A public, verifiable trust score computed entirely from HCS history.
// Counterparties use this to assess an institution's computational trustworthiness.
// ---------------------------------------------------------------------------

export interface IntegrityScore {
  institutionId: string;
  score: number; // 0-10000 (basis points precision)
  scoreLabel: "EXCELLENT" | "GOOD" | "FAIR" | "POOR";
  totalRecords: number;
  matchedAlgorithmVersion: number; // records where algo matched commitment
  tamperedAttempts: number; // detected alteration attempts
  lastCalculated: number;
  breakdown: {
    preCommitCompliance: number; // % of computations with pre-commit
    algorithmVersionStability: number; // % executed on committed algo version
    revealConsistency: number; // % where revealed inputs match commitments
    timeliness: number; // % committed before execution (not after)
  };
}

// ---------------------------------------------------------------------------
// VerificationResult — What Bank B sees when verifying Bank A's record
// ---------------------------------------------------------------------------

export interface VerificationResult {
  recordId: string;
  hcsSequence: string;
  hcsConsensusTimestamp: string;
  institutionName: string;
  computationType: string;
  algorithmVersion: string;
  algorithmHash: string;
  resultSummary: string;
  preCommitTimestamp: string; // human-readable ISO
  postAnchorTimestamp: string; // human-readable ISO
  integrityStatus: "VERIFIED" | "TAMPERED" | "INCOMPLETE" | "NOT_FOUND";
  integrityMessage: string; // human-readable explanation
  hederaExplorerUrl: string; // link to hashscan.io
  verifiedAt: string;

  // Audit disclosure (if institution granted access)
  disclosedInputs?: Record<string, any>;
  disclosedResult?: any;
  zkProofValid?: boolean;
}

// ---------------------------------------------------------------------------
// AuditReport — Regulator-facing report for a time period
// ---------------------------------------------------------------------------

export interface AuditReport {
  institutionId: string;
  institutionName: string;
  periodStart: string;
  periodEnd: string;
  totalComputations: number;
  verifiedComputations: number;
  tamperAttempts: number;
  algorithmVersionChanges: number;
  averagePreCommitLeadTime: number; // ms between commit and execution
  integrityScore: number;
  records: {
    hcsSequence: string;
    computationType: string;
    status: string;
    flag?: string;
  }[];
  auditorNote: string; // generated summary for regulators
  generatedAt: string;
}

// ---------------------------------------------------------------------------
// HCS Message Types — Structured messages published to Hedera topics
// ---------------------------------------------------------------------------

export interface HCSMessage {
  messageType: HCSMessageType;
  recordId: string;
  institutionId: string;
  payload: Record<string, any>;
  signature: string; // Ed25519 signature over payload
  timestamp: number;
}

export enum HCSMessageType {
  INSTITUTION_REGISTERED = "INSTITUTION_REGISTERED",
  PRE_EXECUTION_COMMITMENT = "PRE_EXECUTION_COMMITMENT",
  POST_EXECUTION_ANCHOR = "POST_EXECUTION_ANCHOR",
  SELECTIVE_DISCLOSURE = "SELECTIVE_DISCLOSURE",
  TAMPER_ATTEMPT_DETECTED = "TAMPER_ATTEMPT_DETECTED",
  INTEGRITY_SCORE_UPDATE = "INTEGRITY_SCORE_UPDATE",
}

// ---------------------------------------------------------------------------
// Mirror Node Types
// ---------------------------------------------------------------------------

export interface MirrorMessage {
  consensus_timestamp: string;
  topic_id: string;
  message: string; // base64 encoded
  running_hash: string;
  sequence_number: number;
  payer_account_id: string;
}

export interface TopicInfo {
  topic_id: string;
  memo: string;
  admin_key?: { key: string };
  submit_key?: { key: string };
  created_timestamp: string;
  sequence_number: number;
}

// ---------------------------------------------------------------------------
// Service Parameters
// ---------------------------------------------------------------------------

export interface PreCommitParams {
  institutionId: string;
  computationType: ComputationType;
  inputs: Record<string, any>;
  algorithmVersion: string;
  algorithmCode: string;
}

export interface PostAnchorParams {
  recordId: string;
  result: any;
  resultSummary: string;
  executionDurationMs: number;
}

export interface DisclosureGrantParams {
  recordId: string;
  requestingParty: string;
  requestingPartyPublicKey: string;
}

export interface HederaConfig {
  operatorAccountId: string;
  operatorPrivateKey: string;
  network: string;
  mirrorNodeUrl: string;
  protocolTopicId: string;
}

export interface PlatformStats {
  totalRecords: number;
  totalInstitutions: number;
  avgIntegrityScore: number;
  hcsMessagesPublished: number;
  costToDate: {
    hcsFeesUSD: number;
    hbarCost: number;
  };
}
