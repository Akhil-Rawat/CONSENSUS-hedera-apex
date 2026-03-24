// ============================================================================
// CONSENSUS — Demo Routes
// Pre-configured demo scenarios for the hackathon presentation.
// Each scenario runs end-to-end and returns structured results.
// ============================================================================

import { Router, Request, Response } from "express";
import { ComputationService } from "../services/ComputationService";
import { VerificationService } from "../services/VerificationService";
import { InstitutionService } from "../services/InstitutionService";
import { IntegrityScoreService } from "../services/IntegrityScoreService";
import { CrossInstitutionService } from "../services/CrossInstitutionService";
import { HCSClient } from "../hedera/HCSClient";
import { ComputationType } from "../types";
import {
  DEMO_CREDIT_MODEL_CODE,
  DEMO_AML_MODEL_CODE,
} from "../crypto/AlgorithmRegistry";
import { getPlatformStats } from "../models/store";

export function createDemoRouter(
  computationService: ComputationService,
  verificationService: VerificationService,
  institutionService: InstitutionService,
  integrityScoreService: IntegrityScoreService,
  crossInstitutionService: CrossInstitutionService,
  hcsClient: HCSClient,
): Router {
  const router = Router();

  // -------------------------------------------------------------------------
  // POST /api/demo/run-scenario/single-audit
  // Bank A proves to a regulator that credit assessments were run honestly
  // -------------------------------------------------------------------------
  router.post(
    "/run-scenario/single-audit",
    async (_req: Request, res: Response) => {
      try {
        const steps: any[] = [];

        // Commit 5 credit assessments
        const records = [];
        for (let i = 0; i < 5; i++) {
          const preCommit = await computationService.commitPreExecution({
            institutionId: "bank-a",
            computationType: ComputationType.CREDIT_SCORE,
            inputs: {
              customerId: `CUST-${1000 + i}`,
              annualIncome: 150000 + i * 30000,
              debtToIncome: 0.25 + i * 0.05,
              creditHistory: 48 + i * 12,
              employmentYears: 5 + i * 2,
            },
            algorithmVersion: "credit_model_v2.3.1",
            algorithmCode: DEMO_CREDIT_MODEL_CODE,
          });
          records.push(preCommit);

          steps.push({
            step: `Pre-commit #${i + 1}`,
            hcsSequence: preCommit.preCommitHCSSequence,
            inputCommitment: preCommit.inputCommitment.slice(0, 16) + "...",
          });
        }

        // Wait, then anchor results
        await new Promise((r) => setTimeout(r, 1000));

        const decisions = [
          "APPROVED",
          "APPROVED",
          "REVIEW",
          "APPROVED",
          "DECLINED",
        ];
        const scores = [780, 720, 650, 810, 580];

        for (let i = 0; i < records.length; i++) {
          const anchor = await computationService.anchorPostExecution({
            recordId: records[i].recordId,
            result: { creditScore: scores[i], decision: decisions[i] },
            resultSummary: `${decisions[i]} — Score: ${scores[i]}`,
            executionDurationMs: 800 + Math.floor(Math.random() * 500),
          });

          steps.push({
            step: `Post-anchor #${i + 1}`,
            hcsSequence: anchor.postAnchorHCSSequence,
            resultSummary: anchor.resultSummary,
          });
        }

        // Generate audit report
        const from = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const to = new Date();
        const report = await verificationService.verifyAuditPeriod(
          "bank-a",
          from,
          to,
        );

        res.json({
          scenario: "Single Institution Audit",
          description:
            "Bank A proves to a regulator that credit assessments were run honestly",
          steps,
          auditReport: report,
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/demo/run-scenario/cross-institution
  // Bank A → Bank B verification (45-second syndicated loan)
  // -------------------------------------------------------------------------
  router.post(
    "/run-scenario/cross-institution",
    async (_req: Request, res: Response) => {
      try {
        const result = await crossInstitutionService.runCrossInstitutionDemo(
          "bank-a",
          "bank-b",
        );
        res.json({
          scenario: "Cross-Institution Verification",
          description: "Bank B verifies Bank A's credit assessment in seconds",
          ...result,
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/demo/run-scenario/tamper-detection
  // Shows that committed records cannot be altered
  // -------------------------------------------------------------------------
  router.post(
    "/run-scenario/tamper-detection",
    async (_req: Request, res: Response) => {
      try {
        const steps: any[] = [];

        // Step 1: Normal commit + anchor
        const record = await computationService.commitPreExecution({
          institutionId: "bank-a",
          computationType: ComputationType.CREDIT_SCORE,
          inputs: { customerId: "CUST-TAMPER", creditScore: 720 },
          algorithmVersion: "credit_model_v2.3.1",
          algorithmCode: DEMO_CREDIT_MODEL_CODE,
        });

        const anchor = await computationService.anchorPostExecution({
          recordId: record.recordId,
          result: {
            decision: "DECLINED",
            reason: "insufficient_credit_history",
          },
          resultSummary: "DECLINED",
          executionDurationMs: 892,
        });

        steps.push({
          step: "Original record committed and anchored",
          preCommitSequence: record.preCommitHCSSequence,
          postAnchorSequence: anchor.postAnchorHCSSequence,
          originalResult: "DECLINED",
        });

        // Step 2: Attempt to re-anchor with different result
        let tamperBlocked = false;
        try {
          await computationService.anchorPostExecution({
            recordId: record.recordId,
            result: { decision: "APPROVED", reason: "retroactive_approval" },
            resultSummary: "APPROVED",
            executionDurationMs: 100,
          });
        } catch (err: any) {
          tamperBlocked = true;
          steps.push({
            step: "Tamper attempt blocked",
            error: err.message,
            explanation:
              "The system prevents re-anchoring an already-anchored record",
          });
        }

        // Step 3: Verify original record
        const verification = await verificationService.verifyBySequenceNumber(
          "bank-a",
          anchor.postAnchorHCSSequence,
        );

        steps.push({
          step: "Verification of original record",
          integrityStatus: verification.integrityStatus,
          message: verification.integrityMessage,
          hederaExplorerUrl: verification.hederaExplorerUrl,
        });

        res.json({
          scenario: "Tamper Detection",
          description:
            "Demonstrates that committed records cannot be altered. HCS immutability + temporal ordering make tampering detectable.",
          tamperBlocked,
          steps,
          conclusion:
            "Hedera consensus ordering makes tampering detectable. The earlier HCS sequence number always wins. Cannot be forged.",
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/demo/run-scenario/integrity-score
  // Compute and show integrity scores for all institutions
  // -------------------------------------------------------------------------
  router.post(
    "/run-scenario/integrity-score",
    async (_req: Request, res: Response) => {
      try {
        const institutions = institutionService.getAllInstitutions();
        const scores = [];

        for (const inst of institutions) {
          const score = await integrityScoreService.computeScore(
            inst.institutionId,
          );
          scores.push({
            institution: inst.name,
            score: score.score,
            label: score.scoreLabel,
            breakdown: score.breakdown,
            totalRecords: score.totalRecords,
          });
        }

        res.json({
          scenario: "Computation Integrity Scores",
          description:
            "Public, verifiable trust scores computed from HCS history",
          scores: scores.sort((a, b) => b.score - a.score),
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/demo/stage-records
  // Pre-stage demo records for Bank A (for fast demo without waiting)
  // -------------------------------------------------------------------------
  router.post("/stage-records", async (req: Request, res: Response) => {
    try {
      const count = req.body.count || 50;
      const records = await stageRecords(computationService, count);
      res.json({
        staged: records.length,
        records: records.map((r) => ({
          recordId: r.recordId,
          type: r.computationType,
          resultSummary: r.resultSummary,
          preCommitSequence: r.preCommitHCSSequence,
          postAnchorSequence: r.postAnchorHCSSequence,
        })),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // -------------------------------------------------------------------------
  // GET /api/demo/cost-comparison
  // -------------------------------------------------------------------------
  router.get("/cost-comparison", (_req: Request, res: Response) => {
    const perDay = [1000, 10000, 100000, 1000000];
    const comparisons = perDay.map((n) => ({
      recordsPerDay: n,
      ...hcsClient.estimateDailyCost(n),
    }));
    res.json(comparisons);
  });

  // -------------------------------------------------------------------------
  // GET /api/platform/stats
  // -------------------------------------------------------------------------
  router.get("/stats", (_req: Request, res: Response) => {
    res.json(getPlatformStats());
  });

  return router;
}

// ---------------------------------------------------------------------------
// Stage demo records for Bank A
// ---------------------------------------------------------------------------
async function stageRecords(
  computationService: ComputationService,
  count: number,
) {
  const types = [
    ComputationType.CREDIT_SCORE,
    ComputationType.AML_CHECK,
    ComputationType.RISK_MODEL,
    ComputationType.COLLATERAL_VALUATION,
    ComputationType.KYC_ASSESSMENT,
  ];

  const algoCodes: Record<string, string> = {
    [ComputationType.CREDIT_SCORE]: DEMO_CREDIT_MODEL_CODE,
    [ComputationType.AML_CHECK]: DEMO_AML_MODEL_CODE,
    [ComputationType.RISK_MODEL]: "function riskModel(p) { return p; }",
    [ComputationType.COLLATERAL_VALUATION]:
      "function valueCollateral(a) { return a; }",
    [ComputationType.KYC_ASSESSMENT]: "function kycAssess(c) { return c; }",
  };

  const algoVersions: Record<string, string> = {
    [ComputationType.CREDIT_SCORE]: "credit_model_v2.3.1",
    [ComputationType.AML_CHECK]: "aml_screen_v1.7.0",
    [ComputationType.RISK_MODEL]: "risk_var_v3.1.0",
    [ComputationType.COLLATERAL_VALUATION]: "collateral_v1.2.0",
    [ComputationType.KYC_ASSESSMENT]: "kyc_v2.0.0",
  };

  const results = [];

  for (let i = 0; i < count; i++) {
    const type = types[i % types.length];

    const preCommit = await computationService.commitPreExecution({
      institutionId: "bank-a",
      computationType: type,
      inputs: {
        customerId: `CUST-${String(i + 1).padStart(4, "0")}`,
        amount: Math.floor(Math.random() * 1000000) + 50000,
        riskFactor: Math.random(),
      },
      algorithmVersion: algoVersions[type],
      algorithmCode: algoCodes[type],
    });

    const decisions = [
      "APPROVED",
      "APPROVED",
      "APPROVED",
      "REVIEW",
      "DECLINED",
      "FLAGGED",
    ];
    const decision = decisions[Math.floor(Math.random() * decisions.length)];
    const score = Math.floor(Math.random() * 300) + 550;

    const anchor = await computationService.anchorPostExecution({
      recordId: preCommit.recordId,
      result: { decision, score },
      resultSummary: `${decision}${type === ComputationType.CREDIT_SCORE ? ` — Score: ${score}` : ""}`,
      executionDurationMs: Math.floor(Math.random() * 2000) + 200,
    });

    results.push(anchor);
  }

  return results;
}
