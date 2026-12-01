import { memo, useState } from 'react';
import { ScrollView } from 'react-native';

import { AppCard, AppScreen, AppText, BackButton } from '../../components';
import { useI18n } from '../../i18n';
import {
  getActiveTrustedHelpers,
  getActiveTrustItems
} from '../../store/trust/selectors';
import { getRehearsalItems } from '../../store/trust/triggerPolicy';
import type { ITrustDataSnapshot } from '../../store/trust/types';
import { CardTitleText, MetaMutedText, ScreenTitleText } from '../../theme';
import { ActionGrid } from '../trigger-state/trigger-state.styled';

import { PlanButton } from './PlanButton';

interface IRehearsalScreenProps {
  snapshot: ITrustDataSnapshot;
  showResult: boolean;
  onFinish: () => void;
  onExit: () => void;
}

const steps = [
  {
    id: 'missed',
    title: 'plan.rehearsal.missed',
    hint: 'plan.rehearsal.missedHint'
  },
  { id: 'self', title: 'plan.rehearsal.self', hint: 'plan.rehearsal.selfHint' },
  {
    id: 'contact',
    title: 'plan.rehearsal.contact',
    hint: 'plan.rehearsal.contactHint'
  },
  {
    id: 'result',
    title: 'plan.rehearsal.result',
    hint: 'plan.rehearsal.resultHint'
  }
] as const;

export const RehearsalScreen = memo<IRehearsalScreenProps>(
  ({ snapshot, showResult, onFinish, onExit }) => {
    const { getMessage: t } = useI18n();
    const [index, setIndex] = useState(showResult ? steps.length - 1 : 0);
    const items = getActiveTrustItems(snapshot);
    const helpers = getActiveTrustedHelpers(snapshot);
    const [helperId, setHelperId] = useState(
      helpers.find(helper =>
        items.some(item => item.helperIds.includes(helper.id))
      )?.id
    );
    const assigned = getRehearsalItems(snapshot, helperId);
    const step = steps[index];
    const next = () => {
      if (index === steps.length - 2) onFinish();
      setIndex(index + 1);
    };
    return (
      <AppScreen testID="plan-rehearsal">
        <ScrollView>
          <BackButton label={t('plan.rehearsal.exit')} onPress={onExit} />
          <ScreenTitleText>{t(step.title)}</ScreenTitleText>
          <MetaMutedText marginTop={8}>
            {t('plan.rehearsal.local')}
          </MetaMutedText>
          <ActionGrid>
            <AppCard>
              <AppText>
                {t(step.hint).replace(
                  '{threshold}',
                  String(snapshot.triggerPolicy.missedCheckInThreshold)
                )}
              </AppText>
            </AppCard>
            {(step.id === 'contact' || step.id === 'result') &&
              helpers.map(helper => (
                <PlanButton
                  key={helper.id}
                  selected={helperId === helper.id}
                  label={helper.displayName}
                  onPress={() => setHelperId(helper.id)}
                />
              ))}
            {step.id === 'result' &&
              (assigned.length ? (
                assigned.map(item => (
                  <AppCard key={item.id}>
                    <CardTitleText>{item.title}</CardTitleText>
                    <AppText>{item.summary}</AppText>
                    {item.fileClue ? (
                      <MetaMutedText marginTop={8}>
                        {t('plan.fileClue')} · {item.fileClue}
                      </MetaMutedText>
                    ) : null}
                  </AppCard>
                ))
              ) : (
                <AppText>{t('plan.rehearsal.noItems')}</AppText>
              ))}
            {step.id !== 'result' ? (
              <PlanButton label={t('plan.rehearsal.next')} onPress={next} />
            ) : null}
          </ActionGrid>
        </ScrollView>
      </AppScreen>
    );
  }
);
RehearsalScreen.displayName = 'RehearsalScreen';
