import { VerificationService } from "../services/VerificationService";
import { HederaMirror } from "../hedera/HederaMirror";
import { CommitmentEngine } from "../crypto/CommitmentEngine";
import { store } from "../models/store";

jest.mock("../hedera/HederaMirror");

describe("VerificationService", () => {
  let service: VerificationService;
  let mockMirror: jest.Mocked<HederaMirror>;

  beforeAll(() => {
    mockMirror = HederaMirror as jest.Mocked<HederaMirror>;
    service = new VerificationService(mockMirror, new CommitmentEngine());
  });

  beforeEach(() => {
    jest.clearAllMocks();
    store.records.clear();
  });

  it("should verify a valid record", async () => {
    const postMsg = {
      sequence: "2",
      consensusTimestamp: "1000000000",
      message: JSON.stringify({
        recordId: "rec-1",
        preCommitSequence: "1",
        inputCommitment: "abc123",
        result: "approved",
      }),
    };

    const preMsg = {
      sequence: "1",
      consensusTimestamp: "999000000",
      message: JSON.stringify({
        inputCommitment: "abc123",
        institutionId: "inst-1",
      }),
    };

    mockMirror.getMessage
      .mockResolvedValueOnce(postMsg)
      .mockResolvedValueOnce(preMsg);

    const result = await service.verifyBySequenceNumber("inst-1", "2");

    expect(result.integrityStatus).toBeDefined();
    expect(mockMirror.getMessage).toHaveBeenCalledTimes(2);
  });

  it("should detect missing pre-commit", async () => {
    mockMirror.getMessage.mockResolvedValueOnce({
      sequence: "3",
      consensusTimestamp: "1000000000",
      message: JSON.stringify({ recordId: "rec-2", preCommitSequence: "999" }),
    });

    mockMirror.getMessage.mockResolvedValueOnce(null);

    const result = await service.verifyBySequenceNumber("inst-1", "3");

    expect(result.integrityStatus).toBe("INCOMPLETE");
  });

  it("should detect record not found", async () => {
    mockMirror.getMessage.mockResolvedValueOnce(null);

    const result = await service.verifyBySequenceNumber("inst-1", "999");

    expect(result.integrityStatus).toBe("NOT_FOUND");
  });

  it("should verify audit period", async () => {
    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const to = new Date().toISOString();

    mockMirror.getMessages.mockResolvedValue([
      {
        sequence: "10",
        consensusTimestamp: String(Date.now()),
        message: JSON.stringify({ recordId: "rec-10" }),
      },
    ]);

    const results = await service.verifyAuditPeriod("inst-1", from, to);

    expect(results.length).toBeGreaterThan(0);
  });
});
