// ============================================================================
// CONSENSUS — Audit Routes
// Regulator-facing audit endpoints.
// ============================================================================

import { Router, Request, Response } from "express";
import { AuditService } from "../services/AuditService";

export function createAuditRouter(auditService: AuditService): Router {
  const router = Router();

  // GET /api/audit/:institutionId?from=DATE&to=DATE
  router.get("/:institutionId", async (req: Request, res: Response) => {
    try {
      const { institutionId } = req.params;
      const fromStr = req.query.from as string;
      const toStr = req.query.to as string;

      const fromDate = fromStr
        ? new Date(fromStr)
        : new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const toDate = toStr ? new Date(toStr) : new Date();

      const report = await auditService.generateAuditReport(
        institutionId,
        fromDate,
        toDate,
      );
      res.json(report);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/audit/:institutionId/summary
  router.get("/:institutionId/summary", async (req: Request, res: Response) => {
    try {
      const summary = await auditService.getAuditSummary(
        req.params.institutionId,
      );
      res.json(summary);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/audit/disclosure
  router.post("/disclosure", async (req: Request, res: Response) => {
    try {
      const { recordId, requestingParty, requestingPartyPublicKey } = req.body;
      const result = await auditService.requestDisclosure(
        recordId,
        requestingParty,
        requestingPartyPublicKey || "demo-regulator-key",
      );
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
