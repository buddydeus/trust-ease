import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { createExpoBackupFileAdapter } from '../../../src/appSupport/tabs/backupFileAdapter';
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: 'file:///documents/',
  deleteAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn()
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn()
}));
const adapter = createExpoBackupFileAdapter();
beforeEach(() => jest.resetAllMocks());
test.each([true, false])(
  'cleans up the private picker copy after read (success=%s)',
  async success => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:/cache/DocumentPicker/copy.json' }]
    });
    const reader = FS.readAsStringAsync as jest.Mock;
    if (success) reader.mockResolvedValue('data');
    else reader.mockRejectedValue(Error());
    expect((await adapter.readBackup()).ok).toBe(success);
    expect(FS.deleteAsync).toHaveBeenCalledWith(
      'file:/cache/DocumentPicker/copy.json',
      { idempotent: true }
    );
  }
);
test('keeps the original document when picker returns an external URI', async () => {
  (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///documents/original.json' }]
  });
  (FS.readAsStringAsync as jest.Mock).mockResolvedValue('data');
  expect(await adapter.readBackup()).toEqual({ ok: true, content: 'data' });
  expect(FS.deleteAsync).not.toHaveBeenCalled();
});
test('cancelling the picker performs no I/O', async () => {
  (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
    canceled: true,
    assets: null
  });
  expect(await adapter.readBackup()).toEqual({
    ok: false,
    reason: 'cancelled'
  });
  expect(FS.readAsStringAsync).not.toHaveBeenCalled();
});
test('a system with no sharing target reports failure instead of a successful export', async () => {
  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);
  expect(
    await adapter.writeBackup({ fileName: 'backup.json', content: 'sealed' })
  ).toEqual({ ok: false, reason: 'write-failed' });
  expect(FS.writeAsStringAsync).not.toHaveBeenCalled();
});
