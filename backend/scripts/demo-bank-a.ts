#!/usr/bin/env node

/**
 * Demo: Bank A Workflow
 * Demonstrates pre-execution commitment → private computation → post-execution anchor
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
  console.log("🏦 Bank A: Credit Risk Computation Demo\n");

  try {
    console.log("Step 1: Pre-Execution Commitment");
    console.log("  Inputs: {rate: 5%, principal: $1M, term: 36mo}\n");

    const preRes = await api("POST", "/computation/commit-pre", {
      recordId: `rec-${Date.now()}`,
      institutionId: "BANK_A",
      topicId: process.env.BANK_A_TOPIC_ID || "topic-1",
      inputs: { rate: 0.05, principal: 1000000, term: 36 },
      algo: "DEMO_CREDIT_MODEL_CODE",
    });

    console.log(`  ✓ Pre-commit published`);
    console.log(`    HCS Sequence: ${preRes.preCommitHCSSequence}`);
    console.log(
      `    Commitment: ${preRes.inputCommitment.substring(0, 16)}…\n`,
    );

    console.log("Step 2: Execute Proprietary Credit Model");
    console.log("  [Running Bank A proprietary algorithm…]\n");

    // Simulate delay
    await new Promise((r) => setTimeout(r, 2000));

    const riskScore = 0.087 + Math.random() * 0.03; // 8.7% ± 3%
    console.log(`  ✓ Computation complete`);
    console.log(`    Risk Score: ${(riskScore * 100).toFixed(2)}%`);
    console.log(`    Status: APPROVED\n`);

    console.log("Step 3: Post-Execution Anchor");
    const postRes = await api("POST", "/computation/anchor-post", {
      recordId: preRes.recordId,
      topicId: process.env.BANK_A_TOPIC_ID || "topic-1",
      result: { riskScore, approved: true },
      algo: "DEMO_CREDIT_MODEL_CODE",
    });

    console.log(`  ✓ Post-anchor published`);
    console.log(`    HCS Sequence: ${postRes.postAnchorHCSSequence}`);
    console.log(`    Links to pre-commit: ${preRes.preCommitHCSSequence}\n`);

    console.log("✅ Bank A workflow complete!");
    console.log(`   Record ID: ${preRes.recordId}`);
    console.log(
      `   Verify on platform: Seq #${postRes.postAnchorHCSSequence}\n`,
    );
  } catch (e: any) {
    console.error("❌ Demo failed:", e.message);
    process.exit(1);
  }
}

main();
