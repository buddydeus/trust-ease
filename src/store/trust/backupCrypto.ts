import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  getRandomBytesAsync
} from 'expo-crypto';

import { fromByteArray, toByteArray } from 'base64-js';

import { BACKUP_FORMAT, type IEncryptedBackup } from './backupEnvelope';
import { deriveBackupKeyBytes } from './backupKeyDerivation';

const authenticatedHeader = (salt: string): string =>
  fromByteArray(
    new TextEncoder().encode(
      JSON.stringify([
        BACKUP_FORMAT.product,
        BACKUP_FORMAT.backupSchemaVersion,
        BACKUP_FORMAT.kdf,
        BACKUP_FORMAT.iterations,
        salt,
        BACKUP_FORMAT.cipher
      ])
    )
  );

const deriveKey = async (passphrase: string, salt: Uint8Array) => {
  const bytes = await deriveBackupKeyBytes(passphrase, salt);
  try {
    return await AESEncryptionKey.import(bytes);
  } finally {
    bytes.fill(0);
  }
};

export const sealBackup = async (
  plaintext: string,
  passphrase: string
): Promise<IEncryptedBackup> => {
  const salt = await getRandomBytesAsync(16);
  const encodedSalt = fromByteArray(salt);
  const key = await deriveKey(passphrase, salt);
  const sealed = await aesEncryptAsync(
    new TextEncoder().encode(plaintext),
    key,
    { additionalData: authenticatedHeader(encodedSalt) }
  );
  return {
    ...BACKUP_FORMAT,
    salt: encodedSalt,
    sealed: await sealed.combined('base64')
  };
};

export const openBackup = async (
  header: IEncryptedBackup,
  passphrase: string
): Promise<string> => {
  const key = await deriveKey(passphrase, toByteArray(header.salt));
  try {
    const sealed = AESSealedData.fromCombined(toByteArray(header.sealed), {
      ivLength: 12,
      tagLength: 16
    });
    const bytes = await aesDecryptAsync(sealed, key, {
      additionalData: authenticatedHeader(header.salt)
    });
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('unlock-failed');
  }
};
