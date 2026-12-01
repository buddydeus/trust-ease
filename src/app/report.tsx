import { router } from 'expo-router';

import { memo, useCallback } from 'react';

import { usePlanCommand } from '../appSupport/usePlanCommand';
import { useI18n } from '../i18n';
import { ReportScreen } from '../pages/report/ReportScreen';
import { applyFormalReport } from '../store';

/** 与其它路由保持一致的 memo 占位 props。 */
export interface IReportRouteProps {}

/**
 * 每日申报路由：绑定本地化文案与报平安副作用。
 *
 * @returns 已 memo 的申报路由元素。
 */
const ReportRoute = memo<IReportRouteProps>(() => {
  const run = usePlanCommand();
  const { getMessage } = useI18n();

  const copy = {
    firstEntryLabel: getMessage('dailyReport.firstEntryLabel'),
    encouragement: getMessage('dailyReport.encouragement'),
    primaryButton: getMessage('dailyReport.primaryAction'),
    primaryLine1: getMessage('dailyReport.primaryLine1'),
    primaryLine2: getMessage('dailyReport.primaryLine2'),
    hint: getMessage('dailyReport.hint')
  };

  const handleSubmit = useCallback(async () => {
    await run(async () => {
      await applyFormalReport(new Date().toISOString());
      router.replace('/(tabs)/home');
    });
  }, [run]);

  return (
    <ReportScreen
      copy={copy}
      onSubmit={handleSubmit}
      onSkip={() => router.replace('/(tabs)/home')}
    />
  );
});

ReportRoute.displayName = 'ReportRoute';

export default ReportRoute;
