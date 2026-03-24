// ============================================================================
// CONSENSUS — Commitment Engine
// SHA3-256 based commitment scheme for computation receipts.
//
// Why SHA3 and not SHA2:
// SHA3 (Keccak) was designed specifically for commitment schemes.
// It provides domain separation and is resistant to length-extension attacks.
// Financial regulators increasingly reference NIST SP 800-185 which
// recommends SHA3 for new protocol designs.
// ============================================================================

import { sha3_256 } from "js-sha3";
import crypto from "crypto";

export class CommitmentEngine {
  // ---------------------------------------------------------------------------
  // Input Commitment: SHA3-256 of the encrypted inputs
  // The institution encrypts inputs with their own key, then hashes.
  // Only the hash goes on HCS — no customer data ever touches the ledger.
  // ---------------------------------------------------------------------------
  static computeInputCommitment(encryptedInputs: string): string {
    return sha3_256(encryptedInputs);
  }

  // ---------------------------------------------------------------------------
  // Algorithm Hash: SHA3-256 of (algorithm_source_code + version_string)
  // This binds the exact code to the version label.
  // If the institution changes even one character, the hash changes.
  // ---------------------------------------------------------------------------
  static computeAlgorithmHash(algorithmCode: string, version: string): string {
    return sha3_256(algorithmCode + "||" + version);
  }

  // ---------------------------------------------------------------------------
  // Result Commitment: SHA3-256 of the encrypted result
  // Same pattern as input commitment — encrypted first, then hashed.
  // ---------------------------------------------------------------------------
  static computeResultHash(encryptedResult: string): string {
    return sha3_256(encryptedResult);
  }

  // ---------------------------------------------------------------------------
  // Verify a commitment: re-hash and compare
  // This is what verification does — recompute the hash and check it matches.
  // ---------------------------------------------------------------------------
  static verifyCommitment(data: string, expectedHash: string): boolean {
    const computed = sha3_256(data);
    return computed === expectedHash;
  }

  // ---------------------------------------------------------------------------
  // Generate a random nonce for commitment blinding
  // Prevents rainbow table attacks on low-entropy inputs
  // ---------------------------------------------------------------------------
  static generateNonce(): string {
    return crypto.randomBytes(32).toString("hex");
  }

  // ---------------------------------------------------------------------------
  // Combined commitment with nonce: SHA3-256(nonce || data)
  // Used when inputs might have low entropy (e.g. boolean fields)
  // ---------------------------------------------------------------------------
  static computeBlindedCommitment(data: string, nonce: string): string {
    return sha3_256(nonce + "||" + data);
  }

  // ---------------------------------------------------------------------------
  // Verify blinded commitment
  // ---------------------------------------------------------------------------
  static verifyBlindedCommitment(
    data: string,
    nonce: string,
    expectedHash: string,
  ): boolean {
    return sha3_256(nonce + "||" + data) === expectedHash;
  }
}
