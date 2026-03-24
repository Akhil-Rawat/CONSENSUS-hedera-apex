// ============================================================================
// CONSENSUS — Algorithm Registry
// Manages algorithm versions and their hashes.
// When an institution registers an algorithm version, the code is hashed
// and stored. Subsequent computations must reference a registered version.
// This creates an audit trail of algorithm changes on HCS.
// ============================================================================

import { CommitmentEngine } from "./CommitmentEngine";

export interface AlgorithmEntry {
  algorithmId: string;
  name: string;
  version: string;
  hash: string;
  registeredAt: number;
  registeredBy: string;
  description: string;
}

export class AlgorithmRegistry {
  private algorithms: Map<string, AlgorithmEntry> = new Map();

  // ---------------------------------------------------------------------------
  // Register a new algorithm version
  // Returns the deterministic hash that must match when computation is anchored
  // ---------------------------------------------------------------------------
  registerAlgorithm(params: {
    algorithmId: string;
    name: string;
    version: string;
    code: string;
    registeredBy: string;
    description: string;
  }): AlgorithmEntry {
    const hash = CommitmentEngine.computeAlgorithmHash(
      params.code,
      params.version,
    );
    const key = `${params.algorithmId}:${params.version}`;

    const entry: AlgorithmEntry = {
      algorithmId: params.algorithmId,
      name: params.name,
      version: params.version,
      hash,
      registeredAt: Date.now(),
      registeredBy: params.registeredBy,
      description: params.description,
    };

    this.algorithms.set(key, entry);
    return entry;
  }

  // ---------------------------------------------------------------------------
  // Get algorithm entry by id + version
  // ---------------------------------------------------------------------------
  getAlgorithm(
    algorithmId: string,
    version: string,
  ): AlgorithmEntry | undefined {
    return this.algorithms.get(`${algorithmId}:${version}`);
  }

  // ---------------------------------------------------------------------------
  // Verify that an algorithm hash matches a registered version
  // ---------------------------------------------------------------------------
  verifyAlgorithmHash(
    algorithmId: string,
    version: string,
    providedHash: string,
  ): boolean {
    const entry = this.getAlgorithm(algorithmId, version);
    if (!entry) return false;
    return entry.hash === providedHash;
  }

  // ---------------------------------------------------------------------------
  // Get all versions of an algorithm (for audit: track version changes)
  // ---------------------------------------------------------------------------
  getVersionHistory(algorithmId: string): AlgorithmEntry[] {
    const entries: AlgorithmEntry[] = [];
    for (const [key, entry] of this.algorithms) {
      if (key.startsWith(algorithmId + ":")) {
        entries.push(entry);
      }
    }
    return entries.sort((a, b) => a.registeredAt - b.registeredAt);
  }

  // ---------------------------------------------------------------------------
  // Get all registered algorithms
  // ---------------------------------------------------------------------------
  getAllAlgorithms(): AlgorithmEntry[] {
    return Array.from(this.algorithms.values());
  }

  // ---------------------------------------------------------------------------
  // Pre-register demo algorithms
  // ---------------------------------------------------------------------------
  registerDemoAlgorithms(): void {
    this.registerAlgorithm({
      algorithmId: "credit-model",
      name: "Credit Assessment Model",
      version: "credit_model_v2.3.1",
      code: DEMO_CREDIT_MODEL_CODE,
      registeredBy: "bank-a",
      description:
        "Standard credit scoring model using income, DTI, credit history, and employment factors",
    });

    this.registerAlgorithm({
      algorithmId: "aml-check",
      name: "AML Screening Model",
      version: "aml_screen_v1.7.0",
      code: DEMO_AML_MODEL_CODE,
      registeredBy: "bank-a",
      description: "Anti-money laundering transaction pattern analysis",
    });

    this.registerAlgorithm({
      algorithmId: "risk-model",
      name: "Portfolio Risk Model",
      version: "risk_var_v3.1.0",
      code: DEMO_RISK_MODEL_CODE,
      registeredBy: "bank-a",
      description: "Value-at-Risk calculation for portfolio exposure",
    });

    this.registerAlgorithm({
      algorithmId: "collateral-val",
      name: "Collateral Valuation Model",
      version: "collateral_v1.2.0",
      code: DEMO_COLLATERAL_MODEL_CODE,
      registeredBy: "bank-b",
      description: "Real estate and securities collateral valuation engine",
    });
  }
}

// ---------------------------------------------------------------------------
// Demo algorithm "code" — represents the source that gets hashed.
// In production, this would be the actual model source or container digest.
// ---------------------------------------------------------------------------

export const DEMO_CREDIT_MODEL_CODE = `
function assessCredit(input) {
  let score = 300;
  score += Math.min(input.annualIncome / 1000, 200);
  score += (1 - input.debtToIncome) * 150;
  score += Math.min(input.creditHistory / 12, 10) * 20;
  score += Math.min(input.employmentYears, 20) * 5;
  return {
    score: Math.round(Math.min(score, 850)),
    decision: score >= 700 ? 'APPROVED' : score >= 600 ? 'REVIEW' : 'DECLINED',
    riskTier: score >= 750 ? 'LOW' : score >= 650 ? 'MEDIUM' : 'HIGH'
  };
}`;

export const DEMO_AML_MODEL_CODE = `
function screenAML(transactions) {
  const flags = [];
  const totalVolume = transactions.reduce((s, t) => s + t.amount, 0);
  if (totalVolume > 1000000) flags.push('HIGH_VOLUME');
  const uniqueCountries = new Set(transactions.map(t => t.country)).size;
  if (uniqueCountries > 10) flags.push('MULTI_JURISDICTION');
  return { riskLevel: flags.length > 1 ? 'HIGH' : flags.length === 1 ? 'MEDIUM' : 'LOW', flags };
}`;

export const DEMO_RISK_MODEL_CODE = `
function calculateVaR(portfolio, confidence) {
  const returns = portfolio.map(p => p.dailyReturn);
  returns.sort((a, b) => a - b);
  const index = Math.floor(returns.length * (1 - confidence));
  return { var95: returns[index], portfolioValue: portfolio.reduce((s, p) => s + p.value, 0) };
}`;

export const DEMO_COLLATERAL_MODEL_CODE = `
function valueCollateral(asset) {
  const baseValue = asset.marketValue;
  const haircut = asset.type === 'REAL_ESTATE' ? 0.20 : asset.type === 'SECURITIES' ? 0.15 : 0.30;
  return { adjustedValue: baseValue * (1 - haircut), haircut, assetType: asset.type };
}`;
