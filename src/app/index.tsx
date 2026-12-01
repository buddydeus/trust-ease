import { Redirect } from 'expo-router';

import { memo } from 'react';

import { usePlanState } from '../store/trust/repository';
import { scheduleStatus } from '../store/trust/schedule';

export interface IIndexRouteProps {}

const IndexRoute = memo<IIndexRouteProps>(() => {
  const plan = usePlanState();
  if (!plan) return null;
  if (!plan.device.hasSeenWelcome) return <Redirect href="/welcome" />;
  return (
    <Redirect
      href={scheduleStatus(plan, new Date()).due ? '/report' : '/(tabs)/home'}
    />
  );
});
IndexRoute.displayName = 'IndexRoute';
export default IndexRoute;
