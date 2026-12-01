import { router } from 'expo-router';

import { memo } from 'react';

import { useLocalClock } from '../../appSupport/useLocalClock';
import { useI18n } from '../../i18n';
import { HomeScreen } from '../../pages/home/HomeScreen';
import {
  type LocalReadinessNextAction,
  deriveLocalReadinessSummary,
  isFormalReportForLocalDay
} from '../../store';
import { usePlanState } from '../../store/trust/repository';
import { scheduleStatus } from '../../store/trust/schedule';

/** 预留给将来影响首页组件的深链参数。 */
export interface IHomeRouteProps {}

/**
 * 首页订阅已提交的预案，按本地日期展示申报与缺项。
 *
 * @returns 已 memo 的首页路由元素。
 */
const HomeRoute = memo<IHomeRouteProps>(() => {
  const plan = usePlanState();
  const now = useLocalClock();
  const { getMessage, locale } = useI18n();
  if (!plan) return null;

  const copy = {
    statusLabel: getMessage('home.statusLabel'),
    heroTitle: getMessage('home.heroTitle'),
    heroBody: getMessage('home.heroBody'),
    streakLabel: getMessage('home.streakLabel'),
    offlineLabel: getMessage('home.offlineLabel'),
    onlineLabel: getMessage('home.onlineLabel'),
    dailyStatusPending: getMessage('home.dailyStatus.pending'),
    dailyStatusCompleted: getMessage('home.dailyStatus.completed'),
    dailyStatusLastReport: getMessage('home.dailyStatus.lastReport'),
    dailyStatusNoRecord: getMessage('home.dailyStatus.noRecord'),
    dailyStatusViewAction: getMessage('dailyReport.primaryAction')
  };
  const readiness = deriveLocalReadinessSummary(plan.snapshot);
  const readinessCounts = readiness.counts;
  const activeItemCount = readinessCounts.activeItemCount;
  const activeHelperCount = readinessCounts.activeHelperCount;
  const readinessCopy = {
    heading: getMessage('home.readiness.heading'),
    statusLabels: {
      empty: getMessage('home.readiness.status.empty'),
      'needs-attention': getMessage('home.readiness.status.needsAttention'),
      'ready-for-review': getMessage('home.readiness.status.readyForReview')
    },
    localOnlyNotice: getMessage('home.readiness.localOnlyNotice'),
    sectionLabels: {
      items: getMessage('home.readiness.section.items'),
      helpers: getMessage('home.readiness.section.helpers'),
      assignments: getMessage('home.readiness.section.assignments'),
      trigger: getMessage('home.readiness.section.trigger')
    },
    sectionStatusLabels: {
      complete: getMessage('home.readiness.sectionStatus.complete'),
      'needs-action': getMessage('home.readiness.sectionStatus.needsAction')
    },
    countLabels: {
      items: getMessage('home.readiness.count.items', {
        fallback: '{count} items'
      }).replace('{count}', String(readinessCounts.activeItemCount)),
      helpers: getMessage('home.readiness.count.helpers', {
        fallback: '{count} helpers'
      }).replace('{count}', String(readinessCounts.activeHelperCount)),
      coverage: getMessage('home.readiness.count.coverage', {
        fallback: '{covered} covered / {uncovered} to review'
      })
        .replace('{covered}', String(readinessCounts.coveredItemCount))
        .replace('{uncovered}', String(readinessCounts.uncoveredItemCount))
    },
    actionLabels: {
      'create-item': getMessage('home.readiness.action.createItem'),
      'create-helper': getMessage('home.readiness.action.createHelper'),
      'review-item-assignments': getMessage(
        'home.readiness.action.reviewAssignments'
      ),
      'review-trigger-rehearsal': getMessage(
        'home.readiness.action.reviewTrigger'
      ),
      'review-readiness': getMessage('home.readiness.action.reviewReadiness')
    }
  };

  const handleReadinessAction = (action: LocalReadinessNextAction) => {
    if (action === 'create-item') {
      router.push('/items/new');
      return;
    }

    if (action === 'create-helper') {
      router.push(
        activeHelperCount > 0
          ? ('/helpers' as never)
          : ('/helpers/new' as never)
      );
      return;
    }

    if (action === 'review-item-assignments') {
      router.push(
        activeItemCount > 0 ? ('/items' as never) : ('/items/new' as never)
      );
      return;
    }

    router.push(
      action === 'review-readiness'
        ? ('/plan/rehearsal' as never)
        : '/my/trigger-state'
    );
  };
  const timing = scheduleStatus(plan, now);
  const lastReportedAt = plan.device.lastReportedAt;
  const isReportedToday = isFormalReportForLocalDay(lastReportedAt, now);
  const statusText = timing.thresholdReached
    ? getMessage('schedule.missed').replace('{count}', String(timing.missed))
    : timing.due
      ? getMessage('schedule.due')
      : isReportedToday
        ? copy.dailyStatusCompleted
        : timing.active
          ? getMessage('schedule.notDue')
          : getMessage('schedule.paused');
  const gapText = [
    readinessCounts.uncoveredItemCount
      ? getMessage('schedule.missingHelpers').replace(
          '{count}',
          String(readinessCounts.uncoveredItemCount)
        )
      : '',
    readinessCounts.missingGuidanceCount
      ? getMessage('schedule.missingGuidance').replace(
          '{count}',
          String(readinessCounts.missingGuidanceCount)
        )
      : ''
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <HomeScreen
      onReport={() => router.push('/report')}
      statusText={statusText}
      gapText={gapText}
      dueText={
        timing.dueDay
          ? getMessage('schedule.dueDay').replace(
              '{date}',
              new Date(timing.dueDay + 'T12:00:00').toLocaleDateString(locale)
            )
          : void 0
      }
      copy={copy}
      onReadinessAction={handleReadinessAction}
      readiness={readiness}
      readinessCopy={readinessCopy}
      summary={{ lastReportedAt, isReportedToday, activeItemCount }}
    />
  );
});

HomeRoute.displayName = 'HomeRoute';

export default HomeRoute;
