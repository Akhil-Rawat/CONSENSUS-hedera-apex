// ============================================================================
// CONSENSUS — Configuration
// Loads Hedera credentials and environment settings
// ============================================================================

import dotenv from "dotenv";
import path from "path";
import { HederaConfig } from "./types";

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const config = {
  hedera: {
    operatorAccountId: process.env.HEDERA_OPERATOR_ID || "",
    operatorPrivateKey: process.env.HEDERA_OPERATOR_KEY || "",
    network: process.env.HEDERA_NETWORK || "testnet",
    mirrorNodeUrl:
      process.env.HEDERA_MIRROR_NODE || "https://testnet.mirrornode.hedera.com",
    protocolTopicId: process.env.PROTOCOL_TOPIC_ID || "",
  } as HederaConfig,

  topics: {
    bankA: process.env.BANK_A_TOPIC_ID || "",
    bankB: process.env.BANK_B_TOPIC_ID || "",
  },

  app: {
    port: parseInt(process.env.PORT || "3002", 10),
    frontendUrl: process.env.FRONTEND_URL || "http://localhost:5174",
    jwtSecret: process.env.JWT_SECRET || "consensus-dev-secret",
  },
};

export function validateConfig(): void {
  const required = [
    ["HEDERA_OPERATOR_ID", config.hedera.operatorAccountId],
    ["HEDERA_OPERATOR_KEY", config.hedera.operatorPrivateKey],
  ];

  const missing = required.filter(([, val]) => !val);
  if (missing.length > 0) {
    console.warn(
      `⚠️  Missing required env vars: ${missing.map(([k]) => k).join(", ")}. ` +
        `Some features (live HCS publishing) will use demo mode.`,
    );
  }
}

export default config;
