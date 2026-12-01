import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { ILocalTrustBackupFileAdapter } from '../../store/trust/backup';

// The native picker copies into its DocumentPicker cache subdirectory on both platforms.
const isPickerCopy = (uri: string): boolean => {
  if (!FileSystem.cacheDirectory) return false;
  const file = new URL(uri);
  const cache = new URL('DocumentPicker/', FileSystem.cacheDirectory);
  return (
    file.protocol === 'file:' &&
    file.host === cache.host &&
    file.pathname.startsWith(cache.pathname)
  );
};

export const createExpoBackupFileAdapter =
  (): ILocalTrustBackupFileAdapter => ({
    writeBackup: async ({ fileName, content }) => {
      if (!FileSystem.documentDirectory) {
        return {
          ok: false,
          reason: 'write-failed'
        };
      }

      const uri = `${FileSystem.documentDirectory}${fileName}`;

      try {
        if (!(await Sharing.isAvailableAsync()))
          return { ok: false, reason: 'write-failed' };
        await FileSystem.writeAsStringAsync(uri, content);
        await Sharing.shareAsync(uri, {
          mimeType: 'application/json',
          dialogTitle: fileName,
          UTI: 'public.json'
        });

        return {
          ok: true,
          uri
        };
      } catch {
        return {
          ok: false,
          reason: 'write-failed'
        };
      }
    },
    readBackup: async () => {
      try {
        const picked = await DocumentPicker.getDocumentAsync({
          type: 'application/json',
          copyToCacheDirectory: true,
          multiple: false
        });

        if (picked.canceled || picked.assets.length === 0) {
          return {
            ok: false,
            reason: 'cancelled'
          };
        }

        const uri = picked.assets[0].uri;
        try {
          return { ok: true, content: await FileSystem.readAsStringAsync(uri) };
        } finally {
          if (isPickerCopy(uri))
            await FileSystem.deleteAsync(uri, { idempotent: true });
        }
      } catch {
        return {
          ok: false,
          reason: 'read-failed'
        };
      }
    }
  });
