// ============================================================================
// CONSENSUS — Institution Routes
// ============================================================================

import { Router, Request, Response } from "express";
import { InstitutionService } from "../services/InstitutionService";

export function createInstitutionRouter(
  institutionService: InstitutionService,
): Router {
  const router = Router();

  // POST /api/institution/register
  router.post("/register", async (req: Request, res: Response) => {
    try {
      const { institutionId, name, hcsTopicId } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Institution name is required" });
      }

      const institution = await institutionService.register({
        institutionId,
        name,
        hcsTopicId,
      });

      res.status(201).json({
        institutionId: institution.institutionId,
        name: institution.name,
        hcsTopicId: institution.hcsTopicId,
        registeredAt: new Date(institution.registeredAt).toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/institution/:id
  router.get("/:id", (req: Request, res: Response) => {
    const institution = institutionService.getInstitution(req.params.id);
    if (!institution) {
      return res.status(404).json({ error: "Institution not found" });
    }
    res.json(institution);
  });

  // GET /api/institution
  router.get("/", (_req: Request, res: Response) => {
    res.json(institutionService.getAllInstitutions());
  });

  return router;
}
