// ============================================================================
// CONSENSUS — Verification Routes
// The main public endpoint — what Bank B calls to verify Bank A's record.
//
// GET /api/verify/:institutionId/:hcsSequence
// → Returns a full VerificationResult proving the computation is authentic.
//
// "This is not CONSENSUS telling you the record is valid —
//  this is Hedera consensus proving it."
// ============================================================================

import { Router, Request, Response } from "express";
import { VerificationService } from "../services/VerificationService";
import { IntegrityScoreService } from "../services/IntegrityScoreService";

export function createVerifyRouter(
  verificationService: VerificationService,
  integrityScoreService: IntegrityScoreService,
): Router {
  const router = Router();

  // GET /api/verify/:institutionId/:hcsSequence
  // The core public verification endpoint
  router.get(
    "/:institutionId/:hcsSequence",
    async (req: Request, res: Response) => {
      try {
        const { institutionId, hcsSequence } = req.params;

        const result = await verificationService.verifyBySequenceNumber(
          institutionId,
          hcsSequence,
        );

        res.json(result);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    },
  );

  // GET /api/verify/integrity-score/:institutionId
  // Get the current integrity score for an institution
  router.get(
    "/integrity-score/:institutionId",
    async (req: Request, res: Response) => {
      try {
        const score = await integrityScoreService.computeScore(
          req.params.institutionId,
        );
        res.json(score);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    },
  );

  // GET /api/verify/scores
  // Leaderboard of all institution integrity scores
  router.get("/scores/all", (_req: Request, res: Response) => {
    res.json(integrityScoreService.getAllScores());
  });

  return router;
}
