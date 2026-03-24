// ============================================================================
// CONSENSUS — API hooks
// ============================================================================

const API_BASE = "/api";

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || res.statusText);
  }
  return res.json();
}

// Verification
export async function verifyRecord(institutionId: string, hcsSequence: string) {
  return apiFetch<VerificationResult>(
    `/verify/${institutionId}/${hcsSequence}`,
  );
}

// Institutions
export async function getInstitutions() {
  return apiFetch<Institution[]>("/institution");
}

export async function getInstitution(id: string) {
  return apiFetch<Institution>(`/institution/${id}`);
}

// Computation records
export async function getRecordsByInstitution(institutionId: string) {
  return apiFetch<ComputationRecord[]>(
    `/computation/institution/${institutionId}`,
  );
}

export async function commitPreExecution(params: any) {
  return apiFetch<any>("/computation/commit-pre", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function anchorPostExecution(params: any) {
  return apiFetch<any>("/computation/anchor-post", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

// Audit
export async function getAuditReport(
  institutionId: string,
  from?: string,
  to?: string,
) {
  let url = `/audit/${institutionId}`;
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (params.toString()) url += `?${params}`;
  return apiFetch<AuditReport>(url);
}

export async function getAuditSummary(institutionId: string) {
  return apiFetch<any>(`/audit/${institutionId}/summary`);
}

// Integrity scores
export async function getIntegrityScore(institutionId: string) {
  return apiFetch<IntegrityScore>(`/verify/integrity-score/${institutionId}`);
}

export async function getAllScores() {
  return apiFetch<IntegrityScore[]>("/verify/scores/all");
}

// Demo scenarios
export async function runDemoScenario(scenarioName: string) {
  return apiFetch<any>(`/demo/run-scenario/${scenarioName}`, {
    method: "POST",
  });
}

export async function stageRecords(count: number = 50) {
  return apiFetch<any>("/demo/stage-records", {
    method: "POST",
    body: JSON.stringify({ count }),
  });
}

// Platform
export async function getPlatformStats() {
  return apiFetch<PlatformStats>("/platform/stats");
}

export async function getCostComparison() {
  return apiFetch<CostComparison[]>("/platform/cost-comparison");
}

// Types mirrored from backend
export interface VerificationResult {
  recordId: string;
  hcsSequence: string;
  hcsConsensusTimestamp: string;
  institutionName: string;
  computationType: string;
  algorithmVersion: string;
  algorithmHash: string;
  resultSummary: string;
  preCommitTimestamp: string;
  postAnchorTimestamp: string;
  integrityStatus: "VERIFIED" | "TAMPERED" | "INCOMPLETE" | "NOT_FOUND";
  integrityMessage: string;
  hederaExplorerUrl: string;
  verifiedAt: string;
}

export interface Institution {
  institutionId: string;
  name: string;
  hcsTopicId: string;
  integrityScore: IntegrityScore;
  registeredAt: number;
  totalComputations: number;
  verifiedComputations: number;
}

export interface IntegrityScore {
  institutionId: string;
  score: number;
  scoreLabel: "EXCELLENT" | "GOOD" | "FAIR" | "POOR";
  totalRecords: number;
  matchedAlgorithmVersion: number;
  tamperedAttempts: number;
  lastCalculated: number;
  breakdown: {
    preCommitCompliance: number;
    algorithmVersionStability: number;
    revealConsistency: number;
    timeliness: number;
  };
}

export interface ComputationRecord {
  recordId: string;
  institutionId: string;
  computationType: string;
  inputCommitment: string;
  algorithmHash: string;
  algorithmVersion: string;
  preCommitHCSSequence: string;
  preCommitHCSConsensusTimestamp: string;
  postAnchorHCSSequence: string;
  postAnchorHCSConsensusTimestamp: string;
  resultSummary: string;
  status: string;
  executionDurationMs: number;
  createdAt: number;
}

export interface AuditReport {
  institutionId: string;
  institutionName: string;
  periodStart: string;
  periodEnd: string;
  totalComputations: number;
  verifiedComputations: number;
  tamperAttempts: number;
  algorithmVersionChanges: number;
  averagePreCommitLeadTime: number;
  integrityScore: number;
  records: {
    hcsSequence: string;
    computationType: string;
    status: string;
    flag?: string;
  }[];
  auditorNote: string;
  generatedAt: string;
}

export interface PlatformStats {
  totalRecords: number;
  totalInstitutions: number;
  avgIntegrityScore: number;
  hcsMessagesPublished: number;
  costToDate: { hcsFeesUSD: number; hbarCost: number };
}

export interface CostComparison {
  recordsPerDay: number;
  hcsFeesUSD: number;
  hbarCost: number;
  comparison: Record<string, string>;
}
