import { IntegrityScoreService } from "../services/IntegrityScoreService";
import { HCSClient } from "../hedera/HCSClient";
import { store } from "../models/store";

jest.mock("../hedera/HCSClient");

describe("IntegrityScoreService", () => {
  let service: IntegrityScoreService;
  let mockHcs: jest.Mocked<HCSClient>;

  beforeAll(() => {
    mockHcs = HCSClient as jest.Mocked<HCSClient>;
    service = new IntegrityScoreService(mockHcs);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    store.integrityScores.clear();
  });

  it("should compute score from metrics", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "50",
      timestamp: "1000",
    });

    const records = [
      {
        recordId: "rec-1",
        preCommitHCSSequence: "1",
        postAnchorHCSSequence: "2",
        preCommitHCSConsensusTimestamp: "100000",
        postAnchorHCSConsensusTimestamp: "200000",
        algorithmVersion: "1",
        status: "VERIFIED",
      } as any,
    ];

    const score = await service.computeScore("inst-1", "topic-1", records);

    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(score.score).toBeLessThanOrEqual(10000);
    expect(score.scoreLabel).toMatch(/EXCELLENT|GOOD|FAIR|POOR/);
  });

  it("should mark score as EXCELLENT for good records", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "51",
      timestamp: "1000",
    });

    const records = Array(10)
      .fill(0)
      .map((_, i) => ({
        recordId: `rec-${i}`,
        preCommitHCSSequence: String(i * 2),
        postAnchorHCSSequence: String(i * 2 + 1),
        preCommitHCSConsensusTimestamp: String(100000 + i * 10000),
        postAnchorHCSConsensusTimestamp: String(101000 + i * 10000),
        algorithmVersion: "1",
        status: "VERIFIED",
      })) as any;

    const score = await service.computeScore("inst-2", "topic-2", records);

    expect(score.scoreLabel).toBe("EXCELLENT");
  });

  it("should include breakdown metrics", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "52",
      timestamp: "1000",
    });

    const records = [{ recordId: "r1", status: "VERIFIED" } as any];

    const score = await service.computeScore("inst-3", "topic-3", records);

    expect(score.breakdown.preCommitCompliance).toBeGreaterThanOrEqual(0);
    expect(score.breakdown.algorithmVersionStability).toBeGreaterThanOrEqual(0);
    expect(score.breakdown.revealConsistency).toBeGreaterThanOrEqual(0);
    expect(score.breakdown.timeliness).toBeGreaterThanOrEqual(0);
  });

  it("should penalize tamper attempts", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "53",
      timestamp: "1000",
    });

    const records = [
      { recordId: "r1", status: "VERIFIED" } as any,
      { recordId: "r2", status: "TAMPERED" } as any,
    ];

    const score = await service.computeScore("inst-4", "topic-4", records);

    expect(score.tamperedAttempts).toBe(1);
    expect(score.score).toBeLessThan(9000);
  });
});
