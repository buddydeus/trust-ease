import { memo } from 'react';

import { AppCard, AppText } from '../../components';
import { useI18n } from '../../i18n';
import type { ILocalReadinessSummary } from '../../store/trust/readiness';
import { CardTitleText, MetaMutedText } from '../../theme';
import { ActionGrid } from '../trigger-state/trigger-state.styled';

import { PlanButton } from './PlanButton';

interface IPlanOverviewProps {
  readiness: ILocalReadinessSummary;
  hasResult: boolean;
  openHelpers: () => void;
  openRule: () => void;
  rehearse: () => void;
  openResult: () => void;
}

export const PlanOverview = memo<IPlanOverviewProps>(
  ({ readiness, hasResult, openHelpers, openRule, rehearse, openResult }) => {
    const { getMessage: t } = useI18n();
    const { counts, sections } = readiness;
    const ready = readiness.status === 'ready-for-review';
    return (
      <ActionGrid>
        <AppCard>
          <CardTitleText>
            {t(ready ? 'plan.ready' : 'plan.draft')}
          </CardTitleText>
          {counts.activeItemCount === 0 && (
            <MetaMutedText marginTop={6}>{t('plan.needItem')}</MetaMutedText>
          )}
          {counts.missingGuidanceCount > 0 && (
            <MetaMutedText marginTop={6}>
              {t('plan.needGuidance').replace(
                '{n}',
                String(counts.missingGuidanceCount)
              )}
            </MetaMutedText>
          )}
          {counts.uncoveredItemCount > 0 && (
            <MetaMutedText marginTop={6}>
              {t('plan.needContact').replace(
                '{n}',
                String(counts.uncoveredItemCount)
              )}
            </MetaMutedText>
          )}
          {sections.trigger.status === 'needs-action' && (
            <MetaMutedText marginTop={6}>{t('plan.needRule')}</MetaMutedText>
          )}
        </AppCard>
        <PlanButton
          label={t('plan.contacts').replace(
            '{n}',
            String(counts.activeHelperCount)
          )}
          onPress={openHelpers}
        />
        <PlanButton label={t('plan.rule.title')} onPress={openRule} />
        <PlanButton
          label={t('plan.rehearsal.start')}
          disabled={!ready}
          onPress={rehearse}
        />
        {hasResult && ready ? (
          <PlanButton
            label={t('plan.rehearsal.viewResult')}
            onPress={openResult}
          />
        ) : null}
        <AppText>{t('plan.items')}</AppText>
      </ActionGrid>
    );
  }
);
PlanOverview.displayName = 'PlanOverview';
