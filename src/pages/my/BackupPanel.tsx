import { useFocusEffect } from 'expo-router';

import { useCallback, useRef, useState } from 'react';

import { AppCard } from '../../components';
import { useI18n } from '../../i18n';
import {
  decodeBackup,
  createBackupFile,
  inspectBackup,
  prepareImport,
  replacePlanFromImport,
  type IDecodedBackup,
  type ILocalTrustBackupFileAdapter,
  type ILocalTrustBackupPreview
} from '../../store/trust/backup';
import {
  changePlan,
  PlanRevisionConflictError,
  readPlan
} from '../../store/trust/repository';
import { CardTitleText, MetaMutedText } from '../../theme';

import {
  BackupActionButton,
  BackupActionLabel,
  BackupActionRow,
  BackupNoticeText,
  BackupPassphrase,
  BackupPreviewBlock,
  BackupPreviewLabel,
  BackupPreviewRow,
  BackupPreviewValue,
  BackupStatusText
} from './my.styled';

type Step =
  | { kind: 'idle' | 'export' }
  | { kind: 'unlock'; raw: string }
  | {
      kind: 'review';
      backup: IDecodedBackup;
      preview: ILocalTrustBackupPreview;
    };
const timingMessage = {
  continue: 'backup.timing.continue',
  pause: 'backup.timing.pause',
  paused: 'backup.timing.paused'
} as const;
const errors: Record<string, string> = {
  'malformed-json': 'my.backupErrorMalformed',
  'invalid-snapshot': 'my.backupErrorInvalid',
  'invalid-envelope': 'my.backupErrorInvalid',
  'unsupported-trust-version': 'my.backupErrorUnsupported',
  'unsupported-backup-version': 'my.backupErrorUnsupported',
  'unlock-failed': 'backup.unlockFailed',
  'passphrase-required': 'backup.required',
  'read-failed': 'my.backupErrorReadFailed',
  'write-failed': 'my.backupErrorWriteFailed'
};

const Action = ({
  title,
  onPress,
  secondary = false,
  disabled = false
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) => (
  <BackupActionButton
    accessibilityRole="button"
    accessibilityLabel={title}
    disabled={disabled}
    accessibilityState={{ disabled }}
    $variant={secondary ? 'secondary' : 'primary'}
    onPress={onPress}
  >
    <BackupActionLabel $variant={secondary ? 'secondary' : 'primary'}>
      {title}
    </BackupActionLabel>
  </BackupActionButton>
);
const ValueRow = ({ label, value }: { label: string; value: string }) => (
  <BackupPreviewRow>
    <BackupPreviewLabel>{label}</BackupPreviewLabel>
    <BackupPreviewValue>{value}</BackupPreviewValue>
  </BackupPreviewRow>
);

export const BackupPanel = ({
  adapter
}: {
  adapter: ILocalTrustBackupFileAdapter;
}) => {
  const { getMessage: t } = useI18n();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const generation = useRef(0);
  const reset = useCallback((feedback = '') => {
    generation.current++;
    working.current = false;
    setBusy(false);
    setStep({ kind: 'idle' });
    setPassword('');
    setRepeat('');
    setMessage(feedback);
  }, []);
  useFocusEffect(useCallback(() => () => reset(), [reset]));

  const run = async (
    job: (active: () => boolean) => Promise<void>,
    fallback: string
  ) => {
    if (working.current) return;
    const token = ++generation.current;
    const active = () => generation.current === token;
    working.current = true;
    setBusy(true);
    setMessage('');
    try {
      await job(active);
    } catch (error) {
      if (active())
        setMessage(
          error instanceof Error ? errors[error.message] || fallback : fallback
        );
    } finally {
      if (active()) {
        working.current = false;
        setBusy(false);
      }
    }
  };
  const showPreview = async (backup: IDecodedBackup, active: () => boolean) => {
    const current = await readPlan();
    if (active()) {
      setStep({
        kind: 'review',
        backup,
        preview: prepareImport(backup, current)
      });
      setPassword('');
      setRepeat('');
    }
  };
  const select = () =>
    run(async active => {
      const picked = await adapter.readBackup();
      if (!active()) return;
      if (!picked.ok) {
        if (picked.reason === 'cancelled') {
          reset('my.backupStatusCancelled');
          return;
        }
        throw new Error(picked.reason);
      }
      if (inspectBackup(picked.content).backupSchemaVersion === 2) {
        setStep({ kind: 'unlock', raw: picked.content });
        return;
      }
      await showPreview(await decodeBackup(picked.content), active);
    }, 'my.backupErrorReadFailed');
  const unlock = () =>
    run(async active => {
      if (step.kind === 'unlock')
        await showPreview(await decodeBackup(step.raw, password), active);
    }, 'my.backupErrorReadFailed');
  const saveFile = () => {
    if (!password.length) {
      setMessage('backup.required');
      return;
    }
    if (password !== repeat) {
      setMessage('backup.mismatch');
      return;
    }
    void run(async active => {
      const state = await readPlan();
      const file = await createBackupFile(state.snapshot, password);
      if (!active()) return;
      const result = await adapter.writeBackup(file);
      if (!result.ok) throw new Error(result.reason);
      if (active()) reset('my.backupStatusExported');
    }, 'my.backupErrorWriteFailed');
  };
  const confirm = () =>
    run(async active => {
      if (step.kind !== 'review') return;
      try {
        await changePlan(
          current => replacePlanFromImport(current, step.backup),
          step.preview.revision
        );
      } catch (error) {
        if (!(error instanceof PlanRevisionConflictError)) throw error;
        await showPreview(step.backup, active);
        if (active()) setMessage('backup.changed');
        return;
      }
      if (active()) reset('my.backupStatusImported');
    }, 'my.backupErrorSaveFailed');
  const preview = step.kind === 'review' ? step.preview : null;
  return (
    <AppCard>
      <CardTitleText>{t('my.backupTitle')}</CardTitleText>
      <MetaMutedText marginTop={8}>
        {t('my.backupLocalOnlyNotice')}
      </MetaMutedText>
      {step.kind === 'idle' && (
        <BackupActionRow>
          <Action
            title={t('my.backupExportAction')}
            disabled={busy}
            onPress={() => {
              setMessage('');
              setStep({ kind: 'export' });
            }}
          />
          <Action
            title={t('my.backupImportAction')}
            disabled={busy}
            secondary
            onPress={select}
          />
        </BackupActionRow>
      )}
      {(step.kind === 'export' || step.kind === 'unlock') && (
        <BackupPreviewBlock>
          <BackupNoticeText>
            {t(
              step.kind === 'export' ? 'backup.exportHelp' : 'backup.unlockHelp'
            )}
          </BackupNoticeText>
          <BackupPassphrase
            accessibilityLabel={t('backup.passphrase')}
            placeholder={t('backup.passphrase')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />
          {step.kind === 'export' && (
            <BackupPassphrase
              accessibilityLabel={t('backup.repeat')}
              placeholder={t('backup.repeat')}
              value={repeat}
              onChangeText={setRepeat}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
            />
          )}
          <BackupActionRow>
            <Action
              title={t(
                step.kind === 'export' ? 'backup.encrypt' : 'backup.unlock'
              )}
              disabled={busy}
              onPress={step.kind === 'export' ? saveFile : unlock}
            />
            <Action
              title={t('backup.cancel')}
              secondary
              disabled={busy}
              onPress={() => reset()}
            />
          </BackupActionRow>
        </BackupPreviewBlock>
      )}
      {preview && (
        <BackupPreviewBlock>
          <CardTitleText>{t('my.backupPreviewTitle')}</CardTitleText>
          <ValueRow
            label={t('my.backupPreviewExportedAt')}
            value={preview.exportedAt}
          />
          <ValueRow
            label={t('my.backupPreviewItems')}
            value={`${preview.activeItemCount} / ${preview.archivedItemCount}`}
          />
          <ValueRow
            label={t('my.backupPreviewHelpers')}
            value={`${preview.activeHelperCount} / ${preview.archivedHelperCount}`}
          />
          <ValueRow
            label={t('backup.interval')}
            value={String(preview.interval)}
          />
          <ValueRow
            label={t('backup.threshold')}
            value={String(preview.threshold)}
          />
          <BackupNoticeText>
            {t(preview.confirmed ? 'backup.confirmed' : 'backup.unconfirmed')}
          </BackupNoticeText>
          <BackupNoticeText>
            {t(timingMessage[preview.timing])}
          </BackupNoticeText>
          <BackupStatusText>{t('my.backupReplaceWarning')}</BackupStatusText>
          <BackupActionRow>
            <Action
              title={t('my.backupConfirmImport')}
              disabled={busy}
              onPress={confirm}
            />
            <Action
              title={t('my.backupCancelImport')}
              secondary
              disabled={busy}
              onPress={() => reset('my.backupStatusCancelled')}
            />
          </BackupActionRow>
        </BackupPreviewBlock>
      )}
      {busy || message ? (
        <BackupStatusText accessibilityLiveRegion="polite">
          {t(busy ? 'backup.working' : message)}
        </BackupStatusText>
      ) : null}
    </AppCard>
  );
};
