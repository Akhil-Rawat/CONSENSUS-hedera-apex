import { useState, useEffect, useCallback } from "react";
import * as api from "../api";
import type {
  VerificationResult,
  Institution,
  IntegrityScore,
  ComputationRecord,
  AuditReport,
  PlatformStats,
  CostComparison,
} from "../api";

// ── useVerification ────────────────────────────────────────────────
export function useVerification() {
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(
    async (institutionId: string, hcsSequence: string) => {
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const data = await api.verifyRecord(institutionId, hcsSequence);
        setResult(data);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { result, loading, error, verify };
}

// ── useInstitutions ────────────────────────────────────────────────
export function useInstitutions() {
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getInstitutions();
      setInstitutions(data);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { institutions, loading, error, refresh };
}

// ── useRecords ─────────────────────────────────────────────────────
export function useRecords(institutionId: string | null) {
  const [records, setRecords] = useState<ComputationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const data = await api.getRecordsByInstitution(institutionId);
      setRecords(data);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { records, loading, error, refresh };
}

// ── useIntegrityScore ──────────────────────────────────────────────
export function useIntegrityScore(institutionId: string | null) {
  const [score, setScore] = useState<IntegrityScore | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const data = await api.getIntegrityScore(institutionId);
      setScore(data);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { score, loading, error, refresh };
}

// ── useAudit ───────────────────────────────────────────────────────
export function useAudit(institutionId: string | null) {
  const [report, setReport] = useState<AuditReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(
    async (from?: string, to?: string) => {
      if (!institutionId) return;
      setLoading(true);
      setError(null);
      try {
        const data = await api.getAuditReport(institutionId, from, to);
        setReport(data);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [institutionId],
  );

  return { report, loading, error, generate };
}

// ── usePlatformStats ───────────────────────────────────────────────
export function usePlatformStats() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [costs, setCosts] = useState<CostComparison[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [s, c] = await Promise.all([
        api.getPlatformStats(),
        api.getCostComparison(),
      ]);
      setStats(s);
      setCosts(c);
    } catch {
      // ignore — dashboard degrades gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { stats, costs, loading, refresh };
}

// ── useDemo ────────────────────────────────────────────────────────
export function useDemo() {
  const [output, setOutput] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scenario, setScenario] = useState<string>("");

  const run = useCallback(async (scenarioName: string) => {
    setRunning(true);
    setError(null);
    setOutput(null);
    setScenario(scenarioName);
    try {
      const data = await api.runDemoScenario(scenarioName);
      setOutput(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRunning(false);
    }
  }, []);

  return { output, running, error, scenario, run };
}
