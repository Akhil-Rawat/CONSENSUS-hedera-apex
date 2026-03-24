import { CommitmentEngine } from "../crypto/CommitmentEngine";
import * as crypto from "crypto";

describe("CommitmentEngine", () => {
  const engine = new CommitmentEngine();
  const nonce = crypto.randomBytes(32).toString("hex");
  const sampleInputs = '{"rate": 0.05, "principal": 1000000}';

  it("should produce SHA3-256 commitment", () => {
    const commitment = engine.computeInputCommitment(sampleInputs, nonce);
    expect(commitment).toHaveLength(64); // hex-encoded 256 bits
    expect(/^[a-f0-9]{64}$/.test(commitment)).toBe(true);
  });

  it("should be deterministic", () => {
    const c1 = engine.computeInputCommitment(sampleInputs, nonce);
    const c2 = engine.computeInputCommitment(sampleInputs, nonce);
    expect(c1).toBe(c2);
  });

  it("should differ with different inputs", () => {
    const c1 = engine.computeInputCommitment("input1", nonce);
    const c2 = engine.computeInputCommitment("input2", nonce);
    expect(c1).not.toBe(c2);
  });

  it("should compute algorithm hash", () => {
    const algoCode = "CREDIT_RISK_MODEL_V3";
    const hash = engine.computeAlgorithmHash(algoCode);
    expect(hash).toHaveLength(64);
  });

  it("should compute result hash", () => {
    const result = { riskScore: 0.42, approved: true };
    const hash = engine.computeResultHash(JSON.stringify(result), nonce);
    expect(hash).toHaveLength(64);
  });
});
