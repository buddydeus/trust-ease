import { router, type Href } from 'expo-router';

import { memo, useState } from 'react';

import { useI18n } from '../../i18n';
import { ItemsScreen } from '../../pages/items/ItemsScreen';
import { PlanOverview } from '../../pages/plan/PlanOverview';
import { useRehearsalSession } from '../../pages/plan/rehearsalSession';
import { archiveTrustItem } from '../../store/trust/items';
import { deriveLocalReadinessSummary } from '../../store/trust/readiness';
import { changePlan, usePlanState } from '../../store/trust/repository';
import { getActiveTrustItems } from '../../store/trust/selectors';

const ItemsRoute = memo(() => {
  const plan = usePlanState();
  const { getMessage } = useI18n();
  const [failed, setFailed] = useState(false);
  const resultRevision = useRehearsalSession(state => state.completedRevision);
  if (!plan) return null;

  const archive = async (id: string) => {
    setFailed(false);
    try {
      await changePlan(current => {
        const result = archiveTrustItem(
          current.snapshot,
          id,
          new Date().toISOString()
        );
        if (!result.ok) throw new Error(result.reason);
        return { ...current, snapshot: result.snapshot };
      }, plan.revision);
    } catch {
      setFailed(true);
    }
  };
  return (
    <ItemsScreen
      items={getActiveTrustItems(plan.snapshot)}
      error={failed ? getMessage('plan.saveError') : void 0}
      overview={
        <PlanOverview
          readiness={deriveLocalReadinessSummary(plan.snapshot)}
          hasResult={resultRevision === plan.revision}
          openHelpers={() => router.push('/helpers')}
          openRule={() => router.push('/my/trigger-state')}
          rehearse={() => router.push('/plan/rehearsal' as Href)}
          openResult={() =>
            router.push({
              pathname: '/plan/rehearsal',
              params: { result: '1' }
            } as Href)
          }
        />
      }
      onArchiveItem={archive}
      onCreateItem={() => router.push('/items/new')}
      onEditItem={id =>
        router.push({ pathname: '/items/[id]', params: { id } })
      }
    />
  );
});
ItemsRoute.displayName = 'ItemsRoute';
export default ItemsRoute;
