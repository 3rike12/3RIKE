import {
  TfheClientKey,
  TfheCompactPublicKey,
  TfheConfigBuilder,
  CompactCiphertextList,
} from 'node-tfhe';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEYS_DIR = path.resolve(__dirname, '../../.zama-keys');
const CLIENT_KEY_PATH = path.join(KEYS_DIR, 'client.key');
const PUBLIC_KEY_PATH = path.join(KEYS_DIR, 'public.key');

let clientKey: TfheClientKey | null = null;
let publicKey: TfheCompactPublicKey | null = null;
let initialized = false;

/**
 * Initialize Zama TFHE encryption keys.
 * Generates keys on first run, loads from disk on subsequent runs.
 */
export async function initEncryption(): Promise<void> {
  if (initialized) return;

  try {
    if (!fs.existsSync(KEYS_DIR)) {
      fs.mkdirSync(KEYS_DIR, { recursive: true });
    }
  } catch {
    console.warn('[Zama] Cannot create keys directory (read-only filesystem?). Generating keys in memory only.');
  }

  if (fs.existsSync(CLIENT_KEY_PATH) && fs.existsSync(PUBLIC_KEY_PATH)) {
    console.log('[Zama] Loading existing encryption keys...');
    const clientKeyBytes = new Uint8Array(fs.readFileSync(CLIENT_KEY_PATH));
    const publicKeyBytes = new Uint8Array(fs.readFileSync(PUBLIC_KEY_PATH));
    clientKey = TfheClientKey.deserialize(clientKeyBytes);
    publicKey = TfheCompactPublicKey.deserialize(publicKeyBytes);
  } else {
    console.log('[Zama] Generating new TFHE encryption keys (this may take a moment)...');
    const config = TfheConfigBuilder.default().build();
    clientKey = TfheClientKey.generate(config);
    publicKey = TfheCompactPublicKey.new(clientKey);

    // Persist keys to disk (best-effort)
    try {
      fs.writeFileSync(CLIENT_KEY_PATH, Buffer.from(clientKey.serialize()));
      fs.writeFileSync(PUBLIC_KEY_PATH, Buffer.from(publicKey.serialize()));
      console.log('[Zama] Keys generated and saved.');
    } catch {
      console.warn('[Zama] Keys generated in memory but could not be saved to disk.');
    }
  }

  initialized = true;
  console.log('[Zama] FHE encryption ready.');
}

/**
 * Encrypt a numeric amount using TFHE FHE.
 * Converts float to integer (cents) for encryption since TFHE works with integers.
 * Returns base64-encoded ciphertext.
 */
export function encryptAmount(amount: number): string {
  if (!publicKey) throw new Error('Encryption not initialized');

  // Convert to integer (multiply by 100 for 2 decimal places)
  const intAmount = Math.round(amount * 100);

  const builder = CompactCiphertextList.builder(publicKey);
  builder.push_u32(intAmount);
  const compactList = builder.build();
  const serialized = compactList.serialize();

  return Buffer.from(serialized).toString('base64');
}

/**
 * Decrypt a TFHE-encrypted amount.
 * Returns the original float value.
 */
export function decryptAmount(encryptedBase64: string): number {
  if (!clientKey) throw new Error('Encryption not initialized');

  const buffer = new Uint8Array(Buffer.from(encryptedBase64, 'base64'));
  const compactList = CompactCiphertextList.deserialize(buffer);
  const expanded = compactList.expand();
  const decrypted = expanded.get_uint32(0);

  if (!decrypted) throw new Error('Failed to decrypt amount');

  const intValue = decrypted.decrypt(clientKey);
  return intValue / 100;
}

/**
 * Check if encryption is initialized and available.
 */
export function isEncryptionReady(): boolean {
  return initialized;
}
