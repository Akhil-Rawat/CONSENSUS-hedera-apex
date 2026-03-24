// ============================================================================
// CONSENSUS — Cross-Institution Verification Service
// Handles B2B verification flows: Bank A → Bank B verification.
// This is the 45-second loan syndication demo.
// ============================================================================

import { VerificationResult, ComputationType } from "../types";
import { VerificationService } from "./VerificationService";
import { ComputationService } from "./ComputationService";
import { InstitutionService } from "./InstitutionService";
import { DEMO_CREDIT_MODEL_CODE } from "../crypto/AlgorithmRegistry";

export interface CrossInstitutionVerification {
  originInstitution: string;
  verifyingInstitution: string;
  hcsSequence: string;
  verificationResult: VerificationResult;
  verificationTimeMs: number;
  traditionalProcessDays: number;
  timeSaved: string;
}

export class CrossInstitutionService {
  private verificationService: VerificationService;
  private computationService: ComputationService;
  private institutionService: InstitutionService;

  constructor(
    verificationService: VerificationService,
    computationService: ComputationService,
    institutionService: InstitutionService,
  ) {
    this.verificationService = verificationService;
    this.computationService = computationService;
    this.institutionService = institutionService;
  }

  // ---------------------------------------------------------------------------
  // Run the full B2B verification demo
  // Simulates: Bank A runs credit assessment → Bank B verifies in <5 seconds
  // ---------------------------------------------------------------------------
  async runCrossInstitutionDemo(
    originInstitutionId: string = "bank-a",
    verifyingInstitutionId: string = "bank-b",
  ): Promise<CrossInstitutionVerification> {
    const originInstitution =
      this.institutionService.getInstitution(originInstitutionId);
    const verifyingInstitution = this.institutionService.getInstitution(
      verifyingInstitutionId,
    );

    if (!originInstitution || !verifyingInstitution) {
      throw new Error(
        "Both institutions must be registered for B2B verification",
      );
    }

    // Step 1: Bank A commits to inputs BEFORE running model
    const preCommit = await this.computationService.commitPreExecution({
      institutionId: originInstitutionId,
      computationType: ComputationType.CREDIT_SCORE,
      inputs: {
        customerId: "CUST-7821",
        annualIncome: 280000,
        debtToIncome: 0.31,
        creditHistory: 84,
        employmentYears: 12,
      },
      algorithmVersion: "credit_model_v2.3.1",
      algorithmCode: DEMO_CREDIT_MODEL_CODE,
    });

    // Step 2: Simulate computation time (47 seconds in real demo)
    // For API: shortened to 2 seconds
    await new Promise((r) => setTimeout(r, 2000));

    // Step 3: Anchor the result
    const anchor = await this.computationService.anchorPostExecution({
      recordId: preCommit.recordId,
      result: {
        creditScore: 780,
        decision: "APPROVED",
        riskTier: "LOW",
        maxLoanAmount: 2500000,
      },
      resultSummary: "APPROVED — Score: 780",
      executionDurationMs: 1487,
    });

    // Step 4: Bank B verifies using only the HCS sequence number
    const verifyStart = Date.now();
    const verificationResult =
      await this.verificationService.verifyBySequenceNumber(
        originInstitutionId,
        anchor.postAnchorHCSSequence,
      );
    const verificationTimeMs = Date.now() - verifyStart;

    return {
      originInstitution: originInstitution.name,
      verifyingInstitution: verifyingInstitution.name,
      hcsSequence: anchor.postAnchorHCSSequence,
      verificationResult,
      verificationTimeMs,
      traditionalProcessDays: 21,
      timeSaved: `${21 * 24 * 60 * 60 * 1000 - verificationTimeMs}ms (from 3 weeks to ${verificationTimeMs}ms)`,
    };
  }

  // ---------------------------------------------------------------------------
  // Verify an existing record (Bank B's endpoint)
  // ---------------------------------------------------------------------------
  async verifyExistingRecord(
    originInstitutionId: string,
    hcsSequence: string,
    verifyingInstitutionId: string,
  ): Promise<CrossInstitutionVerification> {
    const originInstitution =
      this.institutionService.getInstitution(originInstitutionId);
    const verifyingInstitution = this.institutionService.getInstitution(
      verifyingInstitutionId,
    );

    const verifyStart = Date.now();
    const verificationResult =
      await this.verificationService.verifyBySequenceNumber(
        originInstitutionId,
        hcsSequence,
      );
    const verificationTimeMs = Date.now() - verifyStart;

    return {
      originInstitution: originInstitution?.name || originInstitutionId,
      verifyingInstitution:
        verifyingInstitution?.name || verifyingInstitutionId,
      hcsSequence,
      verificationResult,
      verificationTimeMs,
      traditionalProcessDays: 21,
      timeSaved: `${verificationTimeMs}ms vs 3 weeks traditional due diligence`,
    };
  }
}
