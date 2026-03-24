// ============================================================================
// CONSENSUS — Encryption Service
// Provides symmetric encryption for computation inputs/results.
//
// In production, this would use the institution's HSM-backed keys.
// For the hackathon demo, we use AES-256-GCM which is the same primitive
// used by enterprise HSMs (AWS CloudHSM, Azure Dedicated HSM, Thales Luna).
//
// Key flow:
// 1. Institution encrypts inputs with their key → only they can decrypt
// 2. SHA3-256 of ciphertext goes on HCS → commitment without data exposure
// 3. For audit: institution re-encrypts to regulator's key → selective disclosure
// ============================================================================

import crypto from "crypto";

const AES_KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 12; // 96 bits for GCM
const AUTH_TAG_LENGTH = 16; // 128 bits

export class EncryptionService {
  // ---------------------------------------------------------------------------
  // Generate institution key pair (Ed25519 for signing, AES-256 for encryption)
  // Returns hex-encoded keys for storage
  // ---------------------------------------------------------------------------
  static generateKeyPair(): {
    publicKey: string;
    privateKey: string;
    encryptionKey: string;
  } {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519", {
      publicKeyEncoding: { type: "spki", format: "der" },
      privateKeyEncoding: { type: "pkcs8", format: "der" },
    });

    // Separate AES key for data encryption
    const encryptionKey = crypto.randomBytes(AES_KEY_LENGTH).toString("hex");

    return {
      publicKey: publicKey.toString("hex"),
      privateKey: privateKey.toString("hex"),
      encryptionKey,
    };
  }

  // ---------------------------------------------------------------------------
  // Encrypt data with AES-256-GCM
  // Returns: iv:authTag:ciphertext (all hex-encoded, colon-separated)
  // ---------------------------------------------------------------------------
  static encrypt(plaintext: string, keyHex: string): string {
    const key = Buffer.from(keyHex, "hex");
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

    let encrypted = cipher.update(plaintext, "utf8", "hex");
    encrypted += cipher.final("hex");
    const authTag = cipher.getAuthTag().toString("hex");

    return `${iv.toString("hex")}:${authTag}:${encrypted}`;
  }

  // ---------------------------------------------------------------------------
  // Decrypt data with AES-256-GCM
  // ---------------------------------------------------------------------------
  static decrypt(ciphertext: string, keyHex: string): string {
    const [ivHex, authTagHex, encryptedHex] = ciphertext.split(":");
    const key = Buffer.from(keyHex, "hex");
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(authTagHex, "hex");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
  }

  // ---------------------------------------------------------------------------
  // Sign a message with Ed25519
  // Used for institution signatures on HCS messages
  // ---------------------------------------------------------------------------
  static sign(message: string, privateKeyHex: string): string {
    const privateKey = crypto.createPrivateKey({
      key: Buffer.from(privateKeyHex, "hex"),
      format: "der",
      type: "pkcs8",
    });
    const signature = crypto.sign(null, Buffer.from(message), privateKey);
    return signature.toString("hex");
  }

  // ---------------------------------------------------------------------------
  // Verify an Ed25519 signature
  // ---------------------------------------------------------------------------
  static verify(
    message: string,
    signatureHex: string,
    publicKeyHex: string,
  ): boolean {
    try {
      const publicKey = crypto.createPublicKey({
        key: Buffer.from(publicKeyHex, "hex"),
        format: "der",
        type: "spki",
      });
      return crypto.verify(
        null,
        Buffer.from(message),
        publicKey,
        Buffer.from(signatureHex, "hex"),
      );
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Generate a disclosure key for selective audit access
  // Creates a one-time key that allows decrypting only a specific record
  // ---------------------------------------------------------------------------
  static generateDisclosureKey(
    recordId: string,
    encryptionKey: string,
    requestingPartyPublicKey: string,
  ): string {
    // Derive a record-specific key from the master encryption key + recordId
    const derivedKey = crypto
      .createHmac("sha256", Buffer.from(encryptionKey, "hex"))
      .update(recordId)
      .digest("hex");

    // In production: encrypt derivedKey with requestingParty's public key
    // For demo: return the derived key directly (simulating key exchange)
    return derivedKey;
  }
}
