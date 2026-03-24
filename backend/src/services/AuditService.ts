// ============================================================================
// CONSENSUS — Audit Service
// Regulator audit flows: generates reports, manages disclosure requests.
// ============================================================================

import { AuditReport } from "../types";
import { VerificationService } from "./VerificationService";
import { InstitutionService } from "./InstitutionService";
import { ComputationService } from "./ComputationService";
import { IntegrityScoreService } from "./IntegrityScoreService";

export class AuditService {
  private verificationService: VerificationService;
  private institutionService: InstitutionService;
  private computationService: ComputationService;
  private integrityScoreService: IntegrityScoreService;

  constructor(
    verificationService: VerificationService,
    institutionService: InstitutionService,
    computationService: ComputationService,
    integrityScoreService: IntegrityScoreService,
  ) {
    this.verificationService = verificationService;
    this.institutionService = institutionService;
    this.computationService = computationService;
    this.integrityScoreService = integrityScoreService;
  }

  // ---------------------------------------------------------------------------
  // Generate a full audit report for a time period
  // ---------------------------------------------------------------------------
  async generateAuditReport(
    institutionId: string,
    fromDate: Date,
    toDate: Date,
  ): Promise<AuditReport> {
    return this.verificationService.verifyAuditPeriod(
      institutionId,
      fromDate,
      toDate,
    );
  }

  // ---------------------------------------------------------------------------
  // Request disclosure for a specific record
  // ---------------------------------------------------------------------------
  async requestDisclosure(
    recordId: string,
    requestingParty: string,
    requestingPartyPublicKey: string,
  ): Promise<{ disclosureKey: string; hcsAuditSequence: string }> {
    return this.computationService.grantAuditAccess({
      recordId,
      requestingParty,
      requestingPartyPublicKey,
    });
  }

  // ---------------------------------------------------------------------------
  // Get institution audit summary
  // ---------------------------------------------------------------------------
  async getAuditSummary(institutionId: string): Promise<{
    institution: any;
    integrityScore: any;
    recentRecords: any[];
    totalRecords: number;
  }> {
    const institution = this.institutionService.getInstitution(institutionId);
    if (!institution) {
      throw new Error(`Institution not found: ${institutionId}`);
    }

    const records =
      this.computationService.getRecordsByInstitution(institutionId);
    const score = this.integrityScoreService.getScore(institutionId);

    return {
      institution: {
        name: institution.name,
        hcsTopicId: institution.hcsTopicId,
        registeredAt: new Date(institution.registeredAt).toISOString(),
        totalComputations: institution.totalComputations,
      },
      integrityScore: score || institution.integrityScore,
      recentRecords: records.slice(0, 20).map((r) => ({
        recordId: r.recordId,
        computationType: r.computationType,
        status: r.status,
        algorithmVersion: r.algorithmVersion,
        preCommitHCSSequence: r.preCommitHCSSequence,
        postAnchorHCSSequence: r.postAnchorHCSSequence,
        resultSummary: r.resultSummary,
        createdAt: new Date(r.createdAt).toISOString(),
      })),
      totalRecords: records.length,
    };
  }
}
