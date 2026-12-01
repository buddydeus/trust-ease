import '../../store/trust/backupWebBackend';
import { fireEvent, render, screen, waitFor } from '../../support/render-app';
import MyRoute from '../../../src/app/(tabs)/my';
import zhCN from '../../../src/locals/zh-CN.json';
import { MyScreen } from '../../../src/pages/my/MyScreen';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import type { ITrustDataSnapshot } from '../../../src/store/trust/types';
import type { IPlanState } from '../../../src/store/trust/repository';

jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb])
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('../../../src/store/trust/repository', () => ({
  PlanRevisionConflictError: class PlanRevisionConflictError extends Error {},
  readPlan: async () => mockPlan,
  changePlan: async (
    mutate: (s: IPlanState) => IPlanState,
    revision: number
  ) => {
    if (mockPlan.revision !== revision)
      throw new (require('../../../src/store/trust/repository').PlanRevisionConflictError)();
    if (mockFailSave) throw Error();
    mockPlan = { ...mutate(mockPlan), revision: revision + 1 };
    return mockPlan;
  }
}));
let mockPlan: IPlanState;
let mockFailSave = false;
beforeEach(() => {
  mockPlan = {
    device: { hasSeenWelcome: true, lastReportedAt: null, anchorDay: null },
    revision: 1,
    snapshot: createDefaultTrustDataSnapshot()
  };
  mockFailSave = false;
});
const createBackupSnapshot = (): ITrustDataSnapshot => ({
  schemaVersion: 1,
  items: [
    {
      id: 'backup-item',
      title: 'Local backup item',
      kind: 'offline',
      summary: 'Imported from backup',
      helperIds: ['backup-helper'],
      status: 'active',
      createdAt: '2026-06-05T12:00:00.000Z',
      updatedAt: '2026-06-05T12:00:00.000Z'
    }
  ],
  helpers: [
    {
      id: 'backup-helper',
      displayName: 'Backup helper',
      relationship: 'Family',
      contactMethod: 'Phone',
      notes: '',
      status: 'active',
      createdAt: '2026-06-05T12:00:00.000Z',
      updatedAt: '2026-06-05T12:00:00.000Z'
    }
  ],
  triggerPolicy: {
    missedCheckInThreshold: 3,
    checkInIntervalDays: 1,
    missingStateEnabled: true,
    simulationEnabled: true,
    updatedAt: '2026-06-05T12:00:00.000Z'
  },
  updatedAt: '2026-06-05T12:00:00.000Z'
});

test('renders and switches runtime skin options from the my page dropdown', () => {
  const setActiveSkin = jest.fn();

  render(
    <MyScreen
      skinOptions={[
        {
          skinId: 'skin-001',
          displayName: 'Sea Salt Teal',
          compatibility: { kind: 'compatible' }
        }
      ]}
      activeSkinId="skin-001"
      onSetActiveSkin={setActiveSkin}
    />
  );

  expect(screen.getByText(zhCN['my.skinTitle'])).toBeTruthy();
  expect(screen.getAllByText('Sea Salt Teal').length).toBeGreaterThan(0);

  fireEvent.press(screen.getByRole('button', { name: zhCN['my.skinTitle'] }));
  const seaSaltOptions = screen.getAllByText('Sea Salt Teal');
  fireEvent.press(seaSaltOptions[seaSaltOptions.length - 1]);

  expect(setActiveSkin).toHaveBeenCalledWith('skin-001');
});

test('renders the default skin runtime ready status', () => {
  render(
    <MyScreen
      skinOptions={[
        {
          skinId: 'skin-001',
          displayName: 'Sea Salt Teal',
          compatibility: { kind: 'compatible' }
        }
      ]}
      skinRuntimeStatus={{
        activeSkinId: 'skin-001',
        skinInitStatus: 'ready',
        skinInitUsedFallback: false,
        skinPackageStates: {
          'skin-001@1.0.0': 'ready'
        }
      }}
    />
  );

  expect(screen.getByText(zhCN['my.skinRuntimeTitle'])).toBeTruthy();
  expect(screen.getAllByText('Sea Salt Teal').length).toBeGreaterThan(0);
  expect(
    screen.getAllByText(zhCN['my.skinRuntimeStatusReady']).length
  ).toBeGreaterThan(0);
});

test('renders a fallback note when skin initialization used fallback', () => {
  render(
    <MyScreen
      skinRuntimeStatus={{
        activeSkinId: 'skin-001',
        skinInitStatus: 'fallback',
        skinInitUsedFallback: true,
        skinPackageStates: {}
      }}
    />
  );

  expect(screen.getByText(zhCN['my.skinRuntimeFallback'])).toBeTruthy();
});

test('renders failed and incompatible package states calmly', () => {
  render(
    <MyScreen
      skinOptions={[
        {
          skinId: 'skin-002',
          displayName: 'Evening Blue',
          compatibility: { kind: 'compatible' }
        },
        {
          skinId: 'skin-003',
          displayName: 'Soft Sand',
          compatibility: { kind: 'compatible' }
        }
      ]}
      skinRuntimeStatus={{
        activeSkinId: 'skin-001',
        skinInitStatus: 'ready',
        skinInitUsedFallback: false,
        skinPackageStates: {
          'skin-002@1.0.0': 'failed',
          'skin-003@1.0.0': 'incompatible'
        }
      }}
    />
  );

  expect(screen.getAllByText('Evening Blue').length).toBeGreaterThan(0);
  expect(
    screen.getAllByText(zhCN['my.skinPackageStateFailed']).length
  ).toBeGreaterThan(0);
  expect(screen.getAllByText('Soft Sand').length).toBeGreaterThan(0);
  expect(
    screen.getByText(zhCN['my.skinPackageStateIncompatible'])
  ).toBeTruthy();
});

test('renders and switches language options from the my page dropdown', () => {
  const useSystemLocale = jest.fn();
  const setManualLocale = jest.fn();

  render(
    <MyScreen
      onUseSystemLocale={useSystemLocale}
      onSetManualLocale={setManualLocale}
    />
  );

  expect(screen.getByText(zhCN['my.languageTitle'])).toBeTruthy();
  expect(screen.getByText(zhCN['my.followSystem'])).toBeTruthy();

  fireEvent.press(
    screen.getByRole('button', { name: zhCN['my.languageTitle'] })
  );
  fireEvent.press(screen.getByText(zhCN['my.english']));

  expect(setManualLocale).toHaveBeenCalledWith('en-US');
});

test('renders remote QA ready package state through status props', () => {
  render(
    <MyScreen
      skinOptions={[
        {
          skinId: 'skin-qa-remote',
          displayName: 'Remote QA Skin',
          compatibility: { kind: 'compatible' }
        }
      ]}
      skinRuntimeStatus={{
        activeSkinId: 'skin-qa-remote',
        skinInitStatus: 'ready',
        skinInitUsedFallback: false,
        skinPackageStates: {
          'skin-qa-remote@1.0.0': 'ready'
        }
      }}
    />
  );

  expect(screen.getAllByText('Remote QA Skin').length).toBeGreaterThan(0);
  expect(
    screen.getAllByText(zhCN['my.skinPackageStateReady']).length
  ).toBeGreaterThan(0);
});

test('renders remote QA failed package state through status props', () => {
  render(
    <MyScreen
      skinOptions={[
        {
          skinId: 'skin-qa-remote',
          displayName: 'Remote QA Skin',
          compatibility: { kind: 'compatible' }
        }
      ]}
      skinRuntimeStatus={{
        activeSkinId: 'skin-001',
        skinInitStatus: 'ready',
        skinInitUsedFallback: false,
        skinPackageStates: {
          'skin-qa-remote@1.0.0': 'failed'
        }
      }}
    />
  );

  expect(screen.getAllByText('Remote QA Skin').length).toBeGreaterThan(0);
  expect(
    screen.getAllByText(zhCN['my.skinPackageStateFailed']).length
  ).toBeGreaterThan(0);
});

const selectedFile = () =>
  JSON.stringify({
    product: 'trust-ease',
    backupSchemaVersion: 1,
    trustDataSchemaVersion: 1,
    exportedAt: '2026-06-05T12:00:00.000Z',
    snapshot: createBackupSnapshot()
  });
const showImport = async () => {
  render(
    <MyRoute
      backupFileAdapter={{
        writeBackup: async () => ({ ok: false, reason: 'write-failed' }),
        readBackup: async () => ({ ok: true, content: selectedFile() })
      }}
    />
  );
  fireEvent.press(
    screen.getByRole('button', { name: zhCN['my.backupImportAction'] })
  );
  await waitFor(() =>
    expect(screen.getByText(zhCN['my.backupPreviewTitle'])).toBeTruthy()
  );
};
const confirm = () =>
  fireEvent.press(
    screen.getByRole('button', { name: zhCN['my.backupConfirmImport'] })
  );
test('legacy file previews without password or mutation; cancelling keeps the previous plan', async () => {
  await showImport();
  expect(screen.getAllByText('1 / 0').length).toBe(2);
  expect(screen.queryByLabelText(zhCN['backup.passphrase'])).toBeNull();
  expect(mockPlan.snapshot.items).toHaveLength(0);
  fireEvent.press(
    screen.getByRole('button', { name: zhCN['my.backupCancelImport'] })
  );
  expect(screen.queryByText(zhCN['my.backupPreviewTitle'])).toBeNull();
  expect(mockPlan.revision).toBe(1);
});
test('stale import shows refreshed timing summary and requires another confirmation', async () => {
  await showImport();
  mockPlan = { ...mockPlan, revision: 2 };
  confirm();
  await waitFor(() =>
    expect(screen.getByText(zhCN['backup.changed'])).toBeTruthy()
  );
  expect(mockPlan.snapshot.items).toHaveLength(0);
  confirm();
  await waitFor(() =>
    expect(screen.getByText(zhCN['my.backupStatusImported'])).toBeTruthy()
  );
  expect(mockPlan.snapshot.items[0].id).toBe('backup-item');
  expect(mockPlan.device.lastReportedAt).toBeNull();
});
test('failed import keeps the verified preview and previous data', async () => {
  await showImport();
  mockFailSave = true;
  confirm();
  await waitFor(() =>
    expect(screen.getByText(zhCN['my.backupErrorSaveFailed'])).toBeTruthy()
  );
  expect(screen.getByText(zhCN['my.backupPreviewTitle'])).toBeTruthy();
  expect(mockPlan.revision).toBe(1);
});
test('export requires a matching passphrase and confirmation before writing a file', () => {
  const writer = jest.fn();
  render(
    <MyRoute
      backupFileAdapter={{
        writeBackup: writer,
        readBackup: async () => ({ ok: false, reason: 'cancelled' })
      }}
    />
  );
  fireEvent.press(
    screen.getByRole('button', { name: zhCN['my.backupExportAction'] })
  );
  fireEvent.changeText(
    screen.getByLabelText(zhCN['backup.passphrase']),
    'first'
  );
  fireEvent.changeText(
    screen.getByLabelText(zhCN['backup.repeat']),
    'different'
  );
  fireEvent.press(screen.getByRole('button', { name: zhCN['backup.encrypt'] }));
  expect(writer).not.toHaveBeenCalled();
  expect(screen.getByText(zhCN['backup.mismatch'])).toBeTruthy();
});

test('exports and unlocks an encrypted plan through the settings UI, then imports only on confirmation', async () => {
  mockPlan = { ...mockPlan, snapshot: createBackupSnapshot() };
  let file = '';
  render(
    <MyRoute
      backupFileAdapter={{
        writeBackup: async ({ content }) => {
          file = content;
          return { ok: true, uri: 'file:///backup.json' };
        },
        readBackup: async () => ({ ok: true, content: file })
      }}
    />
  );
  const press = (label: keyof typeof zhCN) =>
    fireEvent.press(screen.getByRole('button', { name: zhCN[label] }));
  press('my.backupExportAction');
  fireEvent.changeText(
    screen.getByLabelText(zhCN['backup.passphrase']),
    ' 夏天的树 '
  );
  fireEvent.changeText(
    screen.getByLabelText(zhCN['backup.repeat']),
    ' 夏天的树 '
  );
  press('backup.encrypt');
  await screen.findByText(
    zhCN['my.backupStatusExported'],
    {},
    { timeout: 60000 }
  );
  expect(JSON.parse(file).backupSchemaVersion).toBe(2);
  expect(file).not.toContain('Backup helper');
  mockPlan = {
    ...mockPlan,
    revision: 2,
    snapshot: createDefaultTrustDataSnapshot()
  };
  press('my.backupImportAction');
  await screen.findByText(zhCN['backup.unlockHelp']);
  expect(screen.queryByText(zhCN['my.backupPreviewTitle'])).toBeNull();
  fireEvent.changeText(
    screen.getByLabelText(zhCN['backup.passphrase']),
    ' 夏天的树 '
  );
  press('backup.unlock');
  await screen.findByText(
    zhCN['my.backupPreviewTitle'],
    {},
    { timeout: 60000 }
  );
  expect(mockPlan.snapshot.items).toHaveLength(0);
  press('my.backupConfirmImport');
  await screen.findByText(zhCN['my.backupStatusImported']);
  expect(mockPlan.snapshot.items.map(item => item.id)).toEqual(['backup-item']);
}, 120000);
