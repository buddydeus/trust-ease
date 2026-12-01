import { router, useLocalSearchParams } from 'expo-router';

import { memo, useState } from 'react';

import { AppScreen, AppText, BackButton } from '../../components';
import { useI18n } from '../../i18n';
import { RehearsalScreen } from '../../pages/plan/RehearsalScreen';
import { useRehearsalSession } from '../../pages/plan/rehearsalSession';
import { deriveLocalReadinessSummary } from '../../store/trust/readiness';
import { usePlanState, type IPlanState } from '../../store/trust/repository';

interface ISessionProps {
  plan: IPlanState;
  result: boolean;
}
const Session = memo<ISessionProps>(({ plan, result }) => {
  const { getMessage } = useI18n();
  const [revision] = useState(plan.revision);
  const { completedRevision, finish } = useRehearsalSession();
  const exit = () => router.dismissTo('/items');
  const ready =
    deriveLocalReadinessSummary(plan.snapshot).status === 'ready-for-review';
  if (
    !ready ||
    plan.revision !== revision ||
    (result && completedRevision !== revision)
  ) {
    return (
      <AppScreen>
        <BackButton label={getMessage('plan.rehearsal.exit')} onPress={exit} />
        <AppText>{getMessage('plan.rehearsal.unavailable')}</AppText>
      </AppScreen>
    );
  }
  return (
    <RehearsalScreen
      snapshot={plan.snapshot}
      showResult={result}
      onFinish={() => finish(revision)}
      onExit={exit}
    />
  );
});
Session.displayName = 'Session';

const RehearsalRoute = memo(() => {
  const plan = usePlanState();
  const { result } = useLocalSearchParams();
  return plan ? <Session plan={plan} result={result === '1'} /> : null;
});
RehearsalRoute.displayName = 'RehearsalRoute';
export default RehearsalRoute;
