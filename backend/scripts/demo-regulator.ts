#!/usr/bin/env node

/**
 * Demo: Regulator Verification
 * Demonstrates independent verification of Bank A's computation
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
  console.log("🔍 Regulator: Independent Verification Demo\n");

  try {
    // Get a recent Bank A record
    console.log("Step 1: Retrieve Bank A Record");
    const records = await api<any[]>("GET", "/computation/institution/BANK_A");

    if (records.length === 0) {
      console.log("  No records found. Run `npm run demo:bank-a` first.\n");
      return;
    }

    const record = records[records.length - 1]; // Latest
    console.log(`  ✓ Found record: ${record.recordId}`);
    console.log(`    Post-anchor seq: ${record.postAnchorHCSSequence}\n`);

    console.log("Step 2: Verify on Hedera Ledger");
    console.log(`  [Verifying against HCS…]\n`);

    const result = await api(
      "GET",
      `/verify/BANK_A/${record.postAnchorHCSSequence}`,
    );

    console.log(`  ✓ Verification complete`);
    console.log(`    Status: ${result.integrityStatus}`);
    console.log(`    Algorithm: ${result.algorithmVersion}`);
    console.log(
      `    Result Summary: ${result.resultSummary.substring(0, 50)}…`,
    );
    console.log(
      `    Verified at: ${new Date(result.verifiedAt).toLocaleString()}\n`,
    );

    if (result.hederaExplorerUrl) {
      console.log(`  🔗 View on Hashscan: ${result.hederaExplorerUrl}\n`);
    }

    console.log("Step 3: Generate Audit Report");
    const audit = await api("GET", `/audit/BANK_A`);

    console.log(`  ✓ Audit report generated`);
    console.log(`    Total records: ${audit.totalComputations}`);
    console.log(`    Verified: ${audit.verifiedComputations}`);
    console.log(`    Tamper attempts: ${audit.tamperAttempts}`);
    console.log(`    Integrity score: ${audit.integrityScore.toFixed(0)}%\n`);

    console.log("✅ Regulatory verification complete!");
    console.log("   Banks can audit each other without sharing algorithms.\n");
  } catch (e: any) {
    console.error("❌ Demo failed:", e.message);
    process.exit(1);
  }
}

main();
