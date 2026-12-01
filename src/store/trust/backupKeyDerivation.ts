import { requireOptionalNativeModule } from 'expo';

import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { BACKUP_FORMAT } from './backupEnvelope';

interface INativeBackupKeyDerivation {
  deriveKey(passwordUtf8: Uint8Array, salt: Uint8Array): Promise<Uint8Array>;
}

/** Both implementations derive the v2 key from the exact same UTF-8 bytes. */
export const deriveBackupKeyBytes = async (
  passphrase: string,
  salt: Uint8Array
): Promise<Uint8Array> => {
  if (!passphrase.length) throw new Error('passphrase-required');
  if (salt.length !== 16) throw new Error('invalid-envelope');

  const backend = requireOptionalNativeModule<INativeBackupKeyDerivation>(
    'BackupKeyDerivation'
  );
  const password = new TextEncoder().encode(passphrase);
  try {
    const key = backend
      ? await backend.deriveKey(password, salt)
      : await pbkdf2Async(sha256, password, salt, {
          c: BACKUP_FORMAT.iterations,
          dkLen: 32
        });
    if (!(key instanceof Uint8Array) || key.length !== 32) {
      throw new Error('invalid-derived-key');
    }
    return key;
  } finally {
    password.fill(0);
  }
};
