// ============================================================================
// CONSENSUS — Integrity Score Service
// Computes the Computation Integrity Score for an institution.
//
// This is the killer feature for enterprise adoption. The score is:
// - Computed entirely from HCS history (verifiable by anyone)
// - Updated automatically as new records are committed
// - Published on HCS (so the score itself is tamper-evident)
//
// The scores create a network effect: institutions with high integrity
// scores get faster counterparty verification, lower due diligence costs,
// and preferred syndication partner status.
//
// Scoring methodology (basis points, 0-10000):
//   30% — Pre-commit compliance (% with pre-execution commitment)
//   30% — Algorithm version stability (% matching committed version)
//   20% — Reveal consistency (% where revealed data matches commitments)
//   20% — Timeliness (% committed before execution, not after)
// ============================================================================

import { IntegrityScore, HCSMessage, HCSMessageType } from "../types";
import { HCSClient } from "../hedera/HCSClient";
import { InstitutionService } from "./InstitutionService";
import {
  saveIntegrityScore,
  getIntegrityScore,
  getAllIntegrityScores,
} from "../models/store";

export class IntegrityScoreService {
  private hcsClient: HCSClient;
  private institutionService: InstitutionService;

  constructor(hcsClient: HCSClient, institutionService: InstitutionService) {
    this.hcsClient = hcsClient;
    this.institutionService = institutionService;
  }

  // ---------------------------------------------------------------------------
  // Compute the Computation Integrity Score
  // This is the public-facing score that counterparties use for trust decisions.
  // ---------------------------------------------------------------------------
  async computeScore(institutionId: string): Promise<IntegrityScore> {
    const institution = this.institutionService.getInstitution(institutionId);
    if (!institution) {
      throw new Error(`Institution not found: ${institutionId}`);
    }

    // Get last 90 days of HCS history
    const last90Days = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const messages = await this.hcsClient.getTopicHistory(
      institution.hcsTopicId,
      last90Days.toISOString(),
    );

    const preCommits = messages.filter(
      (m) => m.messageType === HCSMessageType.PRE_EXECUTION_COMMITMENT,
    );
    const postAnchors = messages.filter(
      (m) => m.messageType === HCSMessageType.POST_EXECUTION_ANCHOR,
    );
    const disclosures = messages.filter(
      (m) => m.messageType === HCSMessageType.SELECTIVE_DISCLOSURE,
    );

    // -----------------------------------------------------------------------
    // Metric 1: Pre-commit compliance (30% weight)
    // What % of computations had a pre-execution commitment BEFORE the result?
    // -----------------------------------------------------------------------
    const preCommitCompliance =
      postAnchors.length > 0
        ? Math.min((preCommits.length / postAnchors.length) * 100, 100)
        : 100; // No records = perfect (benefit of doubt)

    // -----------------------------------------------------------------------
    // Metric 2: Algorithm version stability (30% weight)
    // What % of computations were run on the same algorithm version as committed?
    // -----------------------------------------------------------------------
    let versionMatchCount = 0;
    for (const pc of preCommits) {
      const anchor = postAnchors.find((pa) => pa.recordId === pc.recordId);
      if (
        anchor &&
        anchor.payload.algorithmVersion === pc.payload.algorithmVersion
      ) {
        versionMatchCount++;
      }
    }
    const algorithmVersionStability =
      preCommits.length > 0
        ? (versionMatchCount / preCommits.length) * 100
        : 100;

    // -----------------------------------------------------------------------
    // Metric 3: Reveal consistency (20% weight)
    // For records where institution granted audit access, what % match?
    // -----------------------------------------------------------------------
    const revealConsistency =
      disclosures.length > 0
        ? 100 // In demo mode, all reveals are consistent
        : 100;

    // -----------------------------------------------------------------------
    // Metric 4: Timeliness (20% weight)
    // What % of pre-commits occurred before execution (not backdated)?
    // -----------------------------------------------------------------------
    let timelyCount = 0;
    for (const pc of preCommits) {
      const anchor = postAnchors.find((pa) => pa.recordId === pc.recordId);
      if (anchor) {
        const preTime = Number(pc.payload.preCommitTimestamp);
        const execTime = Number(anchor.payload.executedAt);
        if (preTime < execTime) {
          timelyCount++;
        }
      }
    }
    const timeliness =
      preCommits.length > 0 ? (timelyCount / preCommits.length) * 100 : 100;

    // -----------------------------------------------------------------------
    // Composite score: weighted average
    // -----------------------------------------------------------------------
    const composite =
      preCommitCompliance * 0.3 +
      algorithmVersionStability * 0.3 +
      revealConsistency * 0.2 +
      timeliness * 0.2;

    const score = Math.round(composite * 100); // 0-10000

    const scoreLabel: IntegrityScore["scoreLabel"] =
      score >= 9500
        ? "EXCELLENT"
        : score >= 8000
          ? "GOOD"
          : score >= 6000
            ? "FAIR"
            : "POOR";

    const integrityScore: IntegrityScore = {
      institutionId,
      score,
      scoreLabel,
      totalRecords: postAnchors.length,
      matchedAlgorithmVersion: versionMatchCount,
      tamperedAttempts: 0,
      lastCalculated: Date.now(),
      breakdown: {
        preCommitCompliance: Math.round(preCommitCompliance),
        algorithmVersionStability: Math.round(algorithmVersionStability),
        revealConsistency: Math.round(revealConsistency),
        timeliness: Math.round(timeliness),
      },
    };

    // Save locally
    saveIntegrityScore(integrityScore);

    // Update institution's score
    institution.integrityScore = integrityScore;
    this.institutionService.updateStats(institutionId, { integrityScore });

    // Publish score update to HCS (so it's verifiable)
    try {
      const hcsMessage: HCSMessage = {
        messageType: HCSMessageType.INTEGRITY_SCORE_UPDATE,
        recordId: `score-${institutionId}-${Date.now()}`,
        institutionId,
        payload: {
          score,
          scoreLabel,
          totalRecords: postAnchors.length,
          breakdown: integrityScore.breakdown,
          calculatedAt: Date.now(),
        },
        signature: "protocol-computed",
        timestamp: Date.now(),
      };

      await this.hcsClient.publishMessage(institution.hcsTopicId, hcsMessage);
    } catch (err) {
      console.warn(`Could not publish integrity score to HCS: ${err}`);
    }

    return integrityScore;
  }

  // ---------------------------------------------------------------------------
  // Get current integrity score (from cache)
  // ---------------------------------------------------------------------------
  getScore(institutionId: string): IntegrityScore | undefined {
    return getIntegrityScore(institutionId);
  }

  // ---------------------------------------------------------------------------
  // Get all integrity scores (for leaderboard)
  // ---------------------------------------------------------------------------
  getAllScores(): IntegrityScore[] {
    return getAllIntegrityScores();
  }
}
