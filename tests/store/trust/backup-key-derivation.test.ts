import { pbkdf2Sync } from 'node:crypto';
import { requireOptionalNativeModule } from 'expo';
import { deriveBackupKeyBytes } from '../../../src/store/trust/backupKeyDerivation';

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));
jest.setTimeout(90000);

const passphrase = ' 安心\u0000🔐 ';
const salt = Uint8Array.from({ length: 16 }, (_, i) => i);
const expected = Buffer.from(
  '6fb8a9d7ca76b739f5f731577920fc9c5c63cc9bde4d0dd8b541f3b331ca42a0',
  'hex'
);

test('passes exact UTF-8 bytes to the native module and wipes the bridge input', async () => {
  let received: Uint8Array | undefined;
  const deriveKey = jest.fn(async (password: Uint8Array, value: Uint8Array) => {
    expect([...password]).toEqual([...Buffer.from(passphrase, 'utf8')]);
    expect(value).toEqual(salt);
    received = password;
    return Uint8Array.from(pbkdf2Sync(password, value, 600000, 32, 'sha256'));
  });
  jest
    .mocked(requireOptionalNativeModule)
    .mockReturnValue({ deriveKey } as never);
  expect(Buffer.from(await deriveBackupKeyBytes(passphrase, salt))).toEqual(
    expected
  );
  expect(deriveKey).toHaveBeenCalledTimes(1);
  expect(received?.every(byte => byte === 0)).toBe(true);
});

test('the portable backend derives the identical v2 key when the module is absent', async () => {
  jest.mocked(requireOptionalNativeModule).mockReturnValue(null);
  expect(Buffer.from(await deriveBackupKeyBytes(passphrase, salt))).toEqual(
    expected
  );
});

test('rejects malformed inputs and propagates native errors', async () => {
  const deriveKey = jest.fn().mockRejectedValue(new Error('native failure'));
  jest
    .mocked(requireOptionalNativeModule)
    .mockReturnValue({ deriveKey } as never);
  await expect(deriveBackupKeyBytes('', salt)).rejects.toThrow();
  await expect(deriveBackupKeyBytes('x', salt.subarray(1))).rejects.toThrow();
  expect(deriveKey).not.toHaveBeenCalled();
  await expect(deriveBackupKeyBytes(passphrase, salt)).rejects.toThrow(
    'native failure'
  );
  deriveKey.mockResolvedValueOnce(new Uint8Array(31));
  await expect(deriveBackupKeyBytes(passphrase, salt)).rejects.toThrow();
});
