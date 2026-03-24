import { EncryptionService } from "../crypto/EncryptionService";

describe("EncryptionService", () => {
  let service: EncryptionService;

  beforeAll(() => {
    service = new EncryptionService();
  });

  it("should encrypt and decrypt data", () => {
    const plaintext = "Sensitive computation result";
    const key = service.generateKeyPair().publicKey;

    const encrypted = service.encryptResult(plaintext, key);
    expect(encrypted).not.toContain(plaintext);

    const decrypted = service.decryptResult(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it("should generate valid key pairs", () => {
    const pair = service.generateKeyPair();
    expect(pair.publicKey).toBeDefined();
    expect(pair.privateKey).toBeDefined();
    expect(pair.publicKey.length).toBeGreaterThan(0);
  });

  it("should sign and verify", () => {
    const pair = service.generateKeyPair();
    const message = "Important audit message";

    const signature = service.sign(message, pair.privateKey);
    const isValid = service.verify(message, signature, pair.publicKey);

    expect(isValid).toBe(true);
  });

  it("should reject invalid signatures", () => {
    const pair = service.generateKeyPair();
    const message = "Important audit message";
    const signature = service.sign(message, pair.privateKey);

    const isValid = service.verify(
      message + "tampered",
      signature,
      pair.publicKey,
    );
    expect(isValid).toBe(false);
  });
});
