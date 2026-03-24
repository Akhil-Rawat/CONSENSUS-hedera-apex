import { ComputationService } from "../services/ComputationService";
import { CommitmentEngine } from "../crypto/CommitmentEngine";
import { EncryptionService } from "../crypto/EncryptionService";
import { HCSClient } from "../hedera/HCSClient";
import { store } from "../models/store";
import * as crypto from "crypto";

// Mock HCSClient
jest.mock("../hedera/HCSClient");

describe("ComputationService", () => {
  let service: ComputationService;
  let mockHcs: jest.Mocked<HCSClient>;

  beforeAll(() => {
    mockHcs = HCSClient as jest.Mocked<HCSClient>;
    service = new ComputationService(
      mockHcs,
      new CommitmentEngine(),
      new EncryptionService(),
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
    store.records.clear();
    store.encryptedInputs.clear();
    store.encryptedResults.clear();
  });

  it("should commit pre-execution", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "123",
      timestamp: "1000",
    });

    const params = {
      recordId: "rec-1",
      institutionId: "inst-1",
      topicId: "topic-1",
      inputs: { rate: 0.05 },
      algo: "CREDIT_MODEL",
    };

    const result = await service.commitPreExecution(params);

    expect(result.recordId).toBe("rec-1");
    expect(result.preCommitHCSSequence).toBe("123");
    expect(mockHcs.publishMessage).toHaveBeenCalled();
  });

  it("should prevent re-anchoring", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "124",
      timestamp: "2000",
    });

    // Create a record in ANCHORED state
    const record = {
      recordId: "rec-2",
      institutionId: "inst-1",
      status: "ANCHORED",
      preCommitHCSSequence: "123",
      postAnchorHCSSequence: "124",
      createdAt: Date.now(),
    };
    store.records.set("rec-2", record as any);

    const params = {
      recordId: "rec-2",
      topicId: "topic-1",
      result: { approved: true },
      algo: "CREDIT_MODEL",
    };

    await expect(service.anchorPostExecution(params)).rejects.toThrow(
      "already anchored",
    );
  });

  it("should grant audit access", async () => {
    mockHcs.publishMessage.mockResolvedValue({
      sequence: "125",
      timestamp: "3000",
    });

    const params = {
      recordId: "rec-3",
      topicId: "topic-1",
      auditeeId: "auditor-1",
      validityDurationHours: 24,
    };

    const result = await service.grantAuditAccess(params);
    expect(result.disclosureKey).toBeDefined();
  });
});
