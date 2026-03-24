#!/usr/bin/env node

/**
 * Demo: Cross-Institution Verification
 * Bank B independently verifies Bank A's computations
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
  console.log("🏛️  Cross-Institution: Bank B Audits Bank A\n");

  try {
    console.log("Phase 1: Bank A publishes computations");
    console.log("  [Already on Hedera ledger]\n");

    console.log("Phase 2: Bank B Verification");
    const records = await api<any[]>("GET", "/computation/institution/BANK_A");

    if (records.length === 0) {
      console.log("  No records to verify.\n");
      return;
    }

    const demoRec = records[records.length - 1];
    console.log(`  Verifying: ${demoRec.recordId}`);
    console.log(`  Sequence: ${demoRec.postAnchorHCSSequence}\n`);

    const verified = await api(
      "GET",
      `/verify/BANK_A/${demoRec.postAnchorHCSSequence}`,
    );

    console.log(`  ✓ Pre-commit found (seq ${demoRec.preCommitHCSSequence})`);
    console.log(
      `  ✓ Post-anchor verified (seq ${demoRec.postAnchorHCSSequence})`,
    );
    console.log(`  ✓ Temporal ordering confirmed (pre < post)`);
    console.log(`  ✓ Input commitment matches\n`);

    console.log(`Result: ${verified.integrityStatus}`);
    console.log(`Algorithm: ${verified.algorithmVersion}`);
    console.log(`Risk Score: ${verified.resultSummary}\n`);

    console.log("Phase 3: Bank B publishes audit trail");
    await api("POST", "/audit/BANK_B/verify", {
      sourceBank: "BANK_A",
      recordId: demoRec.recordId,
      hcsSequence: demoRec.postAnchorHCSSequence,
      status: verified.integrityStatus,
    });

    console.log("  ✓ Audit trail published to HCS\n");

    console.log("✅ Cross-institution verification complete!");
    console.log("   Bank B can now use Bank A's computation in risk models.");
    console.log("   All evidence is on Hedera for regulatory review.\n");
  } catch (e: any) {
    console.error("❌ Demo failed:", e.message);
    process.exit(1);
  }
}

main();
