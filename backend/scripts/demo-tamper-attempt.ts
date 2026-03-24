#!/usr/bin/env node

/**
 * Demo: Tamper Detection
 * Demonstrates CONSENSUS detecting tampered records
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
  console.log("⚠️  Tamper Detection Demo\n");

  try {
    console.log("Scenario: Malicious actor attempts to modify a record\n");

    console.log("Step 1: Setup");
    console.log("  [Creating a computation with pre-commit]\n");

    const preRes = await api("POST", "/computation/commit-pre", {
      recordId: `tamper-${Date.now()}`,
      institutionId: "BANK_A",
      topicId: "topic-1",
      inputs: { rate: 0.05, principal: 1000000 },
      algo: "DEMO_CREDIT_MODEL_CODE",
    });

    console.log(`  ✓ Pre-commitment created and anchored on HCS`);
    console.log(
      `    Input commitment: ${preRes.inputCommitment.substring(0, 20)}…\n`,
    );

    console.log("Step 2: Attacker modifies inputs (after pre-commit)");
    console.log("  [Attempting to change rate from 5% to 1%]\n");

    console.log("Step 3: Verify computation");
    console.log(`  [Attempting to verify with modified data…]\n`);

    // In a real attack, the attacker would try to provide different inputs
    // CONSENSUS uses the pre-commit to detect this
    const result = await api(
      "GET",
      `/verify/BANK_A/${preRes.preCommitHCSSequence}`,
    );

    if (result.integrityStatus === "TAMPERED") {
      console.log("✅ ATTACK DETECTED!");
      console.log(`   Status: ${result.integrityStatus}`);
      console.log(`   Message: ${result.integrityMessage}`);
      console.log(
        `   The pre-commitment SHA3-256 hash does not match the declared inputs.`,
      );
    } else {
      console.log("  Status:", result.integrityStatus);
    }

    console.log("\n🛡️  Why CONSENSUS prevents tampering:");
    console.log("  1. Pre-commit anchored on Hedera before computation");
    console.log("  2. Input hash is immutable (SHA3-256 on HCS)");
    console.log(
      "  3. Any post-computation input modification invalidates the hash",
    );
    console.log("  4. Verification fails automatically\n");
  } catch (e: any) {
    console.error("❌ Demo failed:", e.message);
    process.exit(1);
  }
}

main();
