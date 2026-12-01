import { memo, useRef, useState } from 'react';
import { ScrollView } from 'react-native';

import { AppScreen, AppText, BackButton } from '../../components';
import { useI18n } from '../../i18n';
import type { ILocalTriggerPolicy } from '../../store/trust/types';
import { ScreenTitleText, MetaMutedText } from '../../theme';
import { FormTextInput } from '../items/item-form.styled';
import { PlanButton } from '../plan/PlanButton';

import {
  ActionGrid,
  PolicySummaryCard,
  PolicyCurrentValue
} from './trigger-state.styled';

interface ITriggerStateScreenProps {
  policy: ILocalTriggerPolicy;
  onConfirm: (
    days: number,
    threshold: number,
    enable: boolean
  ) => Promise<void> | void;
  onToggle: (enable: boolean) => Promise<void> | void;
  onBack: () => void;
  onEdit?: () => void;
}

const isPositiveInteger = (text: string): boolean =>
  /^\d+$/.test(text.trim()) &&
  Number.isSafeInteger(Number(text)) &&
  Number(text) > 0;

export const TriggerStateScreen = memo<ITriggerStateScreenProps>(
  ({ policy, onConfirm, onToggle, onBack, onEdit }) => {
    const { getMessage: t } = useI18n();
    const [editing, setEditing] = useState(!policy.confirmed);
    const [days, setDays] = useState(String(policy.checkInIntervalDays));
    const [threshold, setThreshold] = useState(
      String(policy.missedCheckInThreshold)
    );
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const beginEditing = () => {
      onEdit?.();
      setDays(String(policy.checkInIntervalDays));
      setThreshold(String(policy.missedCheckInThreshold));
      setError('');
      setEditing(true);
    };
    const submit = async (operation: () => Promise<void> | void) => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setError('');
      try {
        await operation();
        setEditing(false);
      } catch {
        setError('plan.saveError');
      } finally {
        pending.current = false;
        setBusy(false);
      }
    };
    const confirm = (enable: boolean) => {
      if (!isPositiveInteger(days) || !isPositiveInteger(threshold)) {
        setError('plan.rule.invalid');
        return;
      }
      void submit(() => onConfirm(Number(days), Number(threshold), enable));
    };

    return (
      <AppScreen testID="plan-rule">
        <ScrollView keyboardShouldPersistTaps="handled">
          <BackButton onPress={onBack} />
          <ScreenTitleText>{t('plan.rule.title')}</ScreenTitleText>
          <PolicySummaryCard>
            <PolicyCurrentValue>
              {t(
                policy.missingStateEnabled
                  ? 'plan.rule.enabled'
                  : 'plan.rule.paused'
              )}
            </PolicyCurrentValue>
            <MetaMutedText marginTop={8}>{t('plan.rule.scope')}</MetaMutedText>
            {policy.legacyReminderEnabled !== void 0 && !policy.confirmed ? (
              <MetaMutedText marginTop={8}>
                {t(
                  policy.legacyReminderEnabled
                    ? 'plan.rule.legacyOn'
                    : 'plan.rule.legacyOff'
                )}
              </MetaMutedText>
            ) : null}
          </PolicySummaryCard>
          <ActionGrid>
            <AppText>{t('plan.rule.period')}</AppText>
            {editing ? (
              <FormTextInput
                accessibilityLabel={t('plan.rule.period')}
                value={days}
                onChangeText={setDays}
                keyboardType="number-pad"
              />
            ) : (
              <PolicyCurrentValue>
                {policy.checkInIntervalDays}
              </PolicyCurrentValue>
            )}
            <AppText>{t('plan.rule.threshold')}</AppText>
            {editing ? (
              <FormTextInput
                accessibilityLabel={t('plan.rule.threshold')}
                value={threshold}
                onChangeText={setThreshold}
                keyboardType="number-pad"
              />
            ) : (
              <PolicyCurrentValue>
                {policy.missedCheckInThreshold}
              </PolicyCurrentValue>
            )}
            {error ? (
              <AppText accessibilityRole="alert">{t(error)}</AppText>
            ) : null}
            {editing ? (
              <>
                <MetaMutedText>
                  {t(
                    policy.missingStateEnabled
                      ? 'plan.rule.editHint'
                      : 'plan.rule.enableHint'
                  )}
                </MetaMutedText>
                <PlanButton
                  disabled={busy}
                  label={t('plan.rule.confirm')}
                  onPress={() => confirm(false)}
                />
                {!policy.missingStateEnabled && (
                  <PlanButton
                    disabled={busy}
                    label={t('plan.rule.confirmEnable')}
                    onPress={() => confirm(true)}
                  />
                )}
                <PlanButton
                  disabled={busy}
                  label={t('plan.rule.cancel')}
                  onPress={() => {
                    setEditing(false);
                    setError('');
                  }}
                />
              </>
            ) : (
              <>
                <PlanButton
                  label={t('plan.rule.edit')}
                  onPress={beginEditing}
                />
                {policy.confirmed ? (
                  <PlanButton
                    disabled={busy}
                    label={t(
                      policy.missingStateEnabled
                        ? 'plan.rule.pause'
                        : 'plan.rule.enable'
                    )}
                    onPress={() =>
                      void submit(() => onToggle(!policy.missingStateEnabled))
                    }
                  />
                ) : null}
              </>
            )}
          </ActionGrid>
        </ScrollView>
      </AppScreen>
    );
  }
);
TriggerStateScreen.displayName = 'TriggerStateScreen';
