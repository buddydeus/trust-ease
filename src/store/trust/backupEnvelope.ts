export const BACKUP_FORMAT = {
  product: 'trust-ease',
  backupSchemaVersion: 2,
  kdf: 'PBKDF2-HMAC-SHA-256',
  iterations: 600_000,
  cipher: 'AES-256-GCM'
} as const;

export interface IEncryptedBackup extends Readonly<typeof BACKUP_FORMAT> {
  salt: string;
  sealed: string;
}

// Accept only padded, canonical Base64 before invoking the password KDF.
const base64Size = (encoded: unknown): number => {
  if (
    typeof encoded !== 'string' ||
    encoded.length === 0 ||
    encoded.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
  )
    return -1;
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  const last = encoded.charAt(encoded.length - padding - 1);
  if (
    (padding === 2 && !'AQgw'.includes(last)) ||
    (padding === 1 && !'AEIMQUYcgkosw048'.includes(last))
  )
    return -1;
  return (encoded.length / 4) * 3 - padding;
};

export const readEncryptedHeader = (
  value: Record<string, unknown>
): IEncryptedBackup => {
  if (
    !Object.entries(BACKUP_FORMAT).every(
      ([key, required]) => value[key] === required
    ) ||
    Object.keys(value).length !== 7 ||
    typeof value.salt !== 'string' ||
    base64Size(value.salt) !== 16 ||
    typeof value.sealed !== 'string' ||
    base64Size(value.sealed) <= 28
  )
    throw new Error('invalid-envelope');
  return { ...BACKUP_FORMAT, salt: value.salt, sealed: value.sealed };
};
