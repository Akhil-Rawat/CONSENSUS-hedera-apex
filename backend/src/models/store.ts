// ============================================================================
// CONSENSUS — Data Models (In-Memory Store)
// In-memory storage for institutions, records, and scores.
// For the hackathon, this replaces a database. The critical data
// is on HCS — the local store is just an index for fast lookups.
// ============================================================================

import { Institution, ComputationRecord, IntegrityScore } from "../types";

// ---------------------------------------------------------------------------
// In-memory data stores
// In production, these would be PostgreSQL or similar.
// The important thing: HCS is the source of truth, not these stores.
// These are convenience indexes for fast API responses.
// ---------------------------------------------------------------------------

const institutions: Map<string, Institution> = new Map();
const records: Map<string, ComputationRecord> = new Map();
const integrityScores: Map<string, IntegrityScore> = new Map();

// Indexes for fast lookups
const recordsByInstitution: Map<string, Set<string>> = new Map();
const recordsBySequence: Map<string, string> = new Map(); // hcsSequence -> recordId

// ---------------------------------------------------------------------------
// Institution CRUD
// ---------------------------------------------------------------------------

export function saveInstitution(institution: Institution): void {
  institutions.set(institution.institutionId, institution);
  if (!recordsByInstitution.has(institution.institutionId)) {
    recordsByInstitution.set(institution.institutionId, new Set());
  }
}

export function getInstitution(institutionId: string): Institution | undefined {
  return institutions.get(institutionId);
}

export function getAllInstitutions(): Institution[] {
  return Array.from(institutions.values());
}

// ---------------------------------------------------------------------------
// ComputationRecord CRUD
// ---------------------------------------------------------------------------

export function saveRecord(record: ComputationRecord): void {
  records.set(record.recordId, record);

  // Index by institution
  if (!recordsByInstitution.has(record.institutionId)) {
    recordsByInstitution.set(record.institutionId, new Set());
  }
  recordsByInstitution.get(record.institutionId)!.add(record.recordId);

  // Index by HCS sequence numbers
  if (record.preCommitHCSSequence) {
    recordsBySequence.set(
      `${record.institutionId}:${record.preCommitHCSSequence}`,
      record.recordId,
    );
  }
  if (record.postAnchorHCSSequence) {
    recordsBySequence.set(
      `${record.institutionId}:${record.postAnchorHCSSequence}`,
      record.recordId,
    );
  }
}

export function getRecord(recordId: string): ComputationRecord | undefined {
  return records.get(recordId);
}

export function getRecordBySequence(
  institutionId: string,
  hcsSequence: string,
): ComputationRecord | undefined {
  const recordId = recordsBySequence.get(`${institutionId}:${hcsSequence}`);
  return recordId ? records.get(recordId) : undefined;
}

export function getRecordsByInstitution(
  institutionId: string,
): ComputationRecord[] {
  const recordIds = recordsByInstitution.get(institutionId);
  if (!recordIds) return [];
  return Array.from(recordIds)
    .map((id) => records.get(id)!)
    .filter(Boolean)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function getAllRecords(): ComputationRecord[] {
  return Array.from(records.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export function getRecordCount(): number {
  return records.size;
}

// ---------------------------------------------------------------------------
// IntegrityScore CRUD
// ---------------------------------------------------------------------------

export function saveIntegrityScore(score: IntegrityScore): void {
  integrityScores.set(score.institutionId, score);
}

export function getIntegrityScore(
  institutionId: string,
): IntegrityScore | undefined {
  return integrityScores.get(institutionId);
}

export function getAllIntegrityScores(): IntegrityScore[] {
  return Array.from(integrityScores.values()).sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------------------
// Encrypted data store (for selective disclosure)
// ---------------------------------------------------------------------------
const encryptedInputs: Map<string, string> = new Map();
const encryptedResults: Map<string, string> = new Map();

export function storeEncryptedInputs(
  recordId: string,
  encrypted: string,
): void {
  encryptedInputs.set(recordId, encrypted);
}

export function getEncryptedInputs(recordId: string): string | undefined {
  return encryptedInputs.get(recordId);
}

export function storeEncryptedResult(
  recordId: string,
  encrypted: string,
): void {
  encryptedResults.set(recordId, encrypted);
}

export function getEncryptedResult(recordId: string): string | undefined {
  return encryptedResults.get(recordId);
}

// ---------------------------------------------------------------------------
// Platform stats
// ---------------------------------------------------------------------------

export function getPlatformStats() {
  const allInstitutions = getAllInstitutions();
  const scores = getAllIntegrityScores();
  const avgScore =
    scores.length > 0
      ? Math.round(scores.reduce((s, i) => s + i.score, 0) / scores.length)
      : 0;

  // Count total HCS messages (2 per anchored record: pre-commit + post-anchor)
  const anchoredRecords = Array.from(records.values()).filter(
    (r) => r.postAnchorHCSSequence,
  );
  const committedRecords = Array.from(records.values()).filter(
    (r) => r.preCommitHCSSequence,
  );
  const hcsMessages = anchoredRecords.length + committedRecords.length;

  return {
    totalRecords: records.size,
    totalInstitutions: allInstitutions.length,
    avgIntegrityScore: avgScore,
    hcsMessagesPublished: hcsMessages,
    costToDate: {
      hcsFeesUSD: Math.round(hcsMessages * 0.0001 * 0.08 * 10000) / 10000,
      hbarCost: Math.round(hcsMessages * 0.0001 * 100) / 100,
    },
  };
}
