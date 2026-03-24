import { HCSClient } from "../hedera/HCSClient";

describe("HCSClient", () => {
  let client: HCSClient;

  beforeAll(() => {
    client = new HCSClient();
  });

  it("should enforce 1024-byte message limit", async () => {
    const largeMsg = "x".repeat(1025);

    expect(() => {
      client.publishMessage("topic-1", largeMsg);
    }).toThrow("exceeds 1024");
  });

  it("should accept messages under limit", async () => {
    const msg = "valid message";
    expect(() => {
      client.publishMessage("topic-1", msg);
    }).not.toThrow();
  });

  it("should generate explorer URLs", () => {
    const url = client.getExplorerUrl("topic-1", "42");
    expect(url).toContain("hashscan.io");
    expect(url).toContain("topic-1");
    expect(url).toContain("42");
  });

  it("should estimate daily costs", () => {
    const costs = client.estimateDailyCost(1000);
    expect(costs.hcsFeesUSD).toBeGreaterThan(0);
  });
});
