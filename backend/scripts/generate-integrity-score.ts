#!/usr/bin/env node

/**
 * Demo: Integrity Score Calculation
 * Demonstrates the 4-metric integrity scoring system
 */

import fetch from "node-fetch";

const API_BASE = "http://localhost:3002/api";

async function api<T>(method: string, path: string, body?: any): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

async function main() {
  console.log("📊 Integrity Score Calculation Demo\n");

  try {
    console.log("Fetching institutional integrity scores…\n");

    const institutions = await api<any[]>("GET", "/institution");

    for (const inst of institutions) {
      if (!inst.integrityScore) continue;

      const score = inst.integrityScore;
      const pct = ((score.score / 10000) * 100).toFixed(2);

      console.log(`${inst.name}`);
      console.log(`  Score: ${pct}%/${score.scoreLabel}`);
      console.log(`  Breakdown (30% each + 20%):`);
      console.log(
        `    • Pre-Commit Compliance: ${(score.breakdown.preCommitCompliance / 100).toFixed(1)}%`,
      );
      console.log(
        `    • Algorithm Stability: ${(score.breakdown.algorithmVersionStability / 100).toFixed(1)}%`,
      );
      console.log(
        `    • Reveal Consistency: ${(score.breakdown.revealConsistency / 100).toFixed(1)}%`,
      );
      console.log(
        `    • Timeliness: ${(score.breakdown.timeliness / 100).toFixed(1)}%`,
      );
      console.log(
        `  Records: ${score.totalRecords}, Tamper Attempts: ${score.tamperedAttempts}`,
      );
      console.log();
    }

    console.log("🎯 Scoring Methodology:\n");
    console.log("  30% Pre-Commit Compliance");
    console.log("     → % of computations with pre-execution commitment\n");
    console.log("  30% Algorithm Version Stability");
    console.log(
      "     → Consistency of algorithm versions (fewer changes = higher)\n",
    );
    console.log("  20% Reveal Consistency");
    console.log("     → Accuracy of disclosed inputs vs actual computation\n");
    console.log("  20% Timeliness");
    console.log("     → Median time between pre-commit and post-anchor\n");

    console.log("Score Bands:\n");
    console.log("  EXCELLENT: 90-100% (≥9000 basis points)");
    console.log("  GOOD:      75-89%  (≥7500)");
    console.log("  FAIR:      50-74%  (≥5000)");
    console.log("  POOR:      <50%    (<5000)\n");

    console.log("✅ Demo complete!\n");
  } catch (e: any) {
    console.error("❌ Demo failed:", e.message);
    process.exit(1);
  }
}

main();
