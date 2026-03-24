// ============================================================================
// CONSENSUS — Computation Routes
// Pre-commit and post-anchor endpoints for the two-phase commitment flow.
// ============================================================================

import { Router, Request, Response } from "express";
import { ComputationService } from "../services/ComputationService";
import { ComputationType } from "../types";

export function createComputationRouter(
  computationService: ComputationService,
): Router {
  const router = Router();

  // POST /api/computation/commit-pre
  // Phase 1: Pre-execution commitment
  router.post("/commit-pre", async (req: Request, res: Response) => {
    try {
      const {
        institutionId,
        computationType,
        inputs,
        algorithmVersion,
        algorithmCode,
      } = req.body;

      if (!institutionId || !computationType || !inputs || !algorithmVersion) {
        return res.status(400).json({
          error:
            "Required: institutionId, computationType, inputs, algorithmVersion",
        });
      }

      const record = await computationService.commitPreExecution({
        institutionId,
        computationType: computationType as ComputationType,
        inputs,
        algorithmVersion,
        algorithmCode: algorithmCode || "default-algorithm",
      });

      res.status(201).json({
        recordId: record.recordId,
        preCommitHCSSequence: record.preCommitHCSSequence,
        consensusTimestamp: record.preCommitHCSConsensusTimestamp,
        inputCommitment: record.inputCommitment,
        algorithmHash: record.algorithmHash,
        status: record.status,
        hederaExplorerUrl: `https://hashscan.io/testnet/topic/${record.preCommitHCSSequence}`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/computation/anchor-post
  // Phase 2: Post-execution anchoring
  router.post("/anchor-post", async (req: Request, res: Response) => {
    try {
      const { recordId, result, resultSummary, executionDurationMs } = req.body;

      if (!recordId || !resultSummary) {
        return res.status(400).json({
          error: "Required: recordId, result, resultSummary",
        });
      }

      const record = await computationService.anchorPostExecution({
        recordId,
        result: result || {},
        resultSummary,
        executionDurationMs: executionDurationMs || 0,
      });

      res.json({
        recordId: record.recordId,
        postAnchorHCSSequence: record.postAnchorHCSSequence,
        consensusTimestamp: record.postAnchorHCSConsensusTimestamp,
        resultHash: record.resultHash,
        resultSummary: record.resultSummary,
        status: record.status,
        hederaExplorerUrl: `https://hashscan.io/testnet/topic/${record.postAnchorHCSSequence}`,
        receipt: {
          preCommitSequence: record.preCommitHCSSequence,
          postAnchorSequence: record.postAnchorHCSSequence,
          algorithmVersion: record.algorithmVersion,
          inputCommitment: record.inputCommitment,
          resultHash: record.resultHash,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/computation/disclosure/grant
  // Grant selective audit access to a specific record
  router.post("/disclosure/grant", async (req: Request, res: Response) => {
    try {
      const { recordId, requestingParty, requestingPartyPublicKey } = req.body;

      if (!recordId || !requestingParty) {
        return res.status(400).json({
          error: "Required: recordId, requestingParty",
        });
      }

      const result = await computationService.grantAuditAccess({
        recordId,
        requestingParty,
        requestingPartyPublicKey: requestingPartyPublicKey || "demo-key",
      });

      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/computation/:id
  router.get("/:id", (req: Request, res: Response) => {
    const record = computationService.getRecord(req.params.id);
    if (!record) {
      return res.status(404).json({ error: "Record not found" });
    }
    res.json(record);
  });

  // GET /api/computation/institution/:institutionId
  router.get("/institution/:institutionId", (req: Request, res: Response) => {
    const records = computationService.getRecordsByInstitution(
      req.params.institutionId,
    );
    res.json(records);
  });

  return router;
}
