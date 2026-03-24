#!/usr/bin/env node

/**
 * Setup Script — Initialize CONSENSUS demo environment
 * Creates institutions, stages demo records, computes initial integrity scores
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
  console.log("🚀 CONSENSUS Setup Script\n");

  try {
    console.log("📋 Getting platform stats…");
    const stats = await api("GET", "/demo/platform-stats");
    console.log(`   ✓ ${stats.totalRecords} total records`);
    console.log(`   ✓ ${stats.totalInstitutions} institutions\n`);

    console.log("📦 Staging demo records…");
    const staged = await api("POST", "/demo/stage-records", { count: 50 });
    console.log(`   ✓ Staged ${staged.count || 50} records\n`);

    console.log("🏛️  Registered institutions:");
    const inst = await api("GET", "/institution");
    for (const i of inst) {
      console.log(`   • ${i.name} (${i.institutionId})`);
      console.log(`     Topic: ${i.hcsTopicId}`);
      console.log(`     Records: ${i.totalComputations}`);
    }

    console.log("\n✅ Setup complete! Try:");
    console.log("   • Visit http://localhost:5174 for the UI");
    console.log("   • Run `npm run demo:bank-a` to simulate Bank A workflow");
    console.log(
      "   • Run `npm run demo:cross-institution` for cross-bank flows\n",
    );
  } catch (e: any) {
    console.error("❌ Setup failed:", e.message);
    process.exit(1);
  }
}

main();
