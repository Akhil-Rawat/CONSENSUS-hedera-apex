// ============================================================================
// CONSENSUS — Express Server Entry Point
// Verifiable Computation Receipts on Hedera Consensus Service
//
// This is a Hedera Hello Future: Apex hackathon submission.
// The system proves to counterparties and regulators that financial
// computations were run on declared inputs with declared algorithms,
// using HCS timestamps as legally admissible evidence.
//
// Why Hedera:
// - Deterministic finality in <3 seconds (not probabilistic like Ethereum)
// - $0.0001 per record (not $50,000/day like Ethereum for 1M records)
// - Governed by Google, IBM, Boeing, Deutsche Telekom — names that
//   carry legal weight in corporate boardrooms
// ============================================================================

import express from "express";
import cors from "cors";
import { config, validateConfig } from "./config";
import { HCSClient } from "./hedera/HCSClient";
import { HederaMirror } from "./hedera/HederaMirror";
import { InstitutionService } from "./services/InstitutionService";
import { ComputationService } from "./services/ComputationService";
import { VerificationService } from "./services/VerificationService";
import { IntegrityScoreService } from "./services/IntegrityScoreService";
import { AuditService } from "./services/AuditService";
import { CrossInstitutionService } from "./services/CrossInstitutionService";
import { AlgorithmRegistry } from "./crypto/AlgorithmRegistry";
import { createInstitutionRouter } from "./routes/institution";
import { createComputationRouter } from "./routes/computation";
import { createVerifyRouter } from "./routes/verify";
import { createAuditRouter } from "./routes/audit";
import { createDemoRouter } from "./routes/demo";
import { getPlatformStats } from "./models/store";

async function main() {
  console.log("═".repeat(70));
  console.log("  CONSENSUS — Verifiable Computation Receipts");
  console.log("  Powered by Hedera Consensus Service");
  console.log("═".repeat(70));

  validateConfig();

  // -----------------------------------------------------------------------
  // Initialize core services
  // -----------------------------------------------------------------------

  const hcsClient = new HCSClient(config.hedera);
  const mirrorClient = new HederaMirror(config.hedera.mirrorNodeUrl);
  const institutionService = new InstitutionService(hcsClient);
  const computationService = new ComputationService(
    hcsClient,
    institutionService,
  );
  const verificationService = new VerificationService(
    hcsClient,
    mirrorClient,
    institutionService,
  );
  const integrityScoreService = new IntegrityScoreService(
    hcsClient,
    institutionService,
  );
  const auditService = new AuditService(
    verificationService,
    institutionService,
    computationService,
    integrityScoreService,
  );
  const crossInstitutionService = new CrossInstitutionService(
    verificationService,
    computationService,
    institutionService,
  );

  // Register demo algorithms
  const algorithmRegistry = new AlgorithmRegistry();
  algorithmRegistry.registerDemoAlgorithms();

  // -----------------------------------------------------------------------
  // Register demo institutions
  // -----------------------------------------------------------------------
  console.log("\n  Registering demo institutions...");

  const bankA = await institutionService.register({
    institutionId: "bank-a",
    name: "First National Bank",
    hcsTopicId: config.topics.bankA || undefined,
  });
  console.log(`  ✓ ${bankA.name} — Topic: ${bankA.hcsTopicId}`);

  const bankB = await institutionService.register({
    institutionId: "bank-b",
    name: "Pacific Trust Bank",
    hcsTopicId: config.topics.bankB || undefined,
  });
  console.log(`  ✓ ${bankB.name} — Topic: ${bankB.hcsTopicId}`);

  // -----------------------------------------------------------------------
  // Stage initial demo records for Bank A
  // -----------------------------------------------------------------------
  console.log("\n  Staging demo computation records...");
  const demoCount = 20;
  const types = [
    "CREDIT_SCORE",
    "AML_CHECK",
    "RISK_MODEL",
    "COLLATERAL_VALUATION",
    "KYC_ASSESSMENT",
  ];
  const algoVersions: Record<string, string> = {
    CREDIT_SCORE: "credit_model_v2.3.1",
    AML_CHECK: "aml_screen_v1.7.0",
    RISK_MODEL: "risk_var_v3.1.0",
    COLLATERAL_VALUATION: "collateral_v1.2.0",
    KYC_ASSESSMENT: "kyc_v2.0.0",
  };

  for (let i = 0; i < demoCount; i++) {
    const type = types[i % types.length] as any;
    const instId = i < 15 ? "bank-a" : "bank-b";

    try {
      const preCommit = await computationService.commitPreExecution({
        institutionId: instId,
        computationType: type,
        inputs: {
          customerId: `CUST-${String(i + 1).padStart(4, "0")}`,
          amount: Math.floor(Math.random() * 1000000) + 50000,
          riskFactor: Math.round(Math.random() * 100) / 100,
        },
        algorithmVersion: algoVersions[type] || "v1.0.0",
        algorithmCode: `demo-${type}-code`,
      });

      const decisions = [
        "APPROVED",
        "APPROVED",
        "APPROVED",
        "REVIEW",
        "DECLINED",
      ];
      const decision = decisions[i % decisions.length];
      const score = 550 + Math.floor(Math.random() * 300);

      await computationService.anchorPostExecution({
        recordId: preCommit.recordId,
        result: { decision, score },
        resultSummary: `${decision}${type === "CREDIT_SCORE" ? ` — Score: ${score}` : ""}`,
        executionDurationMs: 200 + Math.floor(Math.random() * 2000),
      });
    } catch (err) {
      // Ignore staging errors
    }
  }

  console.log(`  ✓ ${demoCount} demo records staged`);

  // Compute initial integrity scores
  try {
    await integrityScoreService.computeScore("bank-a");
    await integrityScoreService.computeScore("bank-b");
    console.log("  ✓ Integrity scores computed");
  } catch {
    // Ignore scoring errors during startup
  }

  // -----------------------------------------------------------------------
  // Express app
  // -----------------------------------------------------------------------

  const app = express();

  app.use(cors({ origin: config.app.frontendUrl, credentials: true }));
  app.use(express.json({ limit: "1mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "CONSENSUS",
      demoMode: hcsClient.isDemoMode,
      uptime: process.uptime(),
    });
  });

  // Platform stats
  app.get("/api/platform/stats", (_req, res) => {
    res.json(getPlatformStats());
  });

  // Cost comparison
  app.get("/api/platform/cost-comparison", (_req, res) => {
    const amounts = [1000, 10000, 100000, 1000000];
    res.json(
      amounts.map((n) => ({
        recordsPerDay: n,
        ...hcsClient.estimateDailyCost(n),
      })),
    );
  });

  // API routes
  app.use("/api/institution", createInstitutionRouter(institutionService));
  app.use("/api/computation", createComputationRouter(computationService));
  app.use(
    "/api/verify",
    createVerifyRouter(verificationService, integrityScoreService),
  );
  app.use("/api/audit", createAuditRouter(auditService));
  app.use(
    "/api/demo",
    createDemoRouter(
      computationService,
      verificationService,
      institutionService,
      integrityScoreService,
      crossInstitutionService,
      hcsClient,
    ),
  );

  // -----------------------------------------------------------------------
  // Start server
  // -----------------------------------------------------------------------

  const port = config.app.port;
  app.listen(port, () => {
    console.log("\n" + "─".repeat(70));
    console.log(`  CONSENSUS server running on http://localhost:${port}`);
    console.log(
      `  Mode: ${hcsClient.isDemoMode ? "DEMO (in-memory HCS)" : "LIVE (Hedera testnet)"}`,
    );
    console.log("");
    console.log("  Endpoints:");
    console.log(`    GET  /api/health`);
    console.log(`    GET  /api/platform/stats`);
    console.log(`    GET  /api/verify/:institutionId/:hcsSequence`);
    console.log(`    POST /api/computation/commit-pre`);
    console.log(`    POST /api/computation/anchor-post`);
    console.log(`    GET  /api/audit/:institutionId`);
    console.log(`    POST /api/demo/run-scenario/:scenarioName`);
    console.log("─".repeat(70));
  });
}

main().catch((err) => {
  console.error("Failed to start CONSENSUS:", err);
  process.exit(1);
});
