import './backupWebBackend';
import { pbkdf2Sync } from 'node:crypto';
import { requireOptionalNativeModule } from 'expo';
import { AESSealedData } from 'expo-crypto';

import {
  createBackupFile,
  decodeBackup
} from '../../../src/store/trust/backup';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';

jest.setTimeout(120000);

test('the backup export and unlock commands dispatch the KDF through the installed module', async () => {
  const deriveKey = jest.fn(async (password: Uint8Array, salt: Uint8Array) =>
    Uint8Array.from(pbkdf2Sync(password, salt, 600000, 32, 'sha256'))
  );
  jest
    .mocked(requireOptionalNativeModule)
    .mockReturnValue({ deriveKey } as never);
  const snapshot = createDefaultTrustDataSnapshot();
  const file = await createBackupFile(snapshot, ' 安心\u0000🔐 ');
  expect(deriveKey).toHaveBeenCalledTimes(1);
  // Expo Crypto's Android binding accepts only bytes for fromCombined.
  const parseSealed = AESSealedData.fromCombined.bind(AESSealedData);
  const nativeSealed = jest
    .spyOn(AESSealedData, 'fromCombined')
    .mockImplementation((input, config) => {
      if (!(input instanceof Uint8Array)) throw new TypeError('expected bytes');
      return parseSealed(input, config);
    });
  try {
    const decoded = await decodeBackup(file.content, ' 安心\u0000🔐 ');
    expect(deriveKey).toHaveBeenCalledTimes(2);
    expect(decoded.snapshot.items).toEqual(snapshot.items);
    expect(decoded.version).toBe(2);
  } finally {
    nativeSealed.mockRestore();
  }
});
