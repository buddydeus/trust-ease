import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';

import { memo } from 'react';

import { returnFromPlanScreen } from '../../appSupport/returnFromPlanScreen';
import {
  ItemFormScreen,
  type IItemFormValues
} from '../../pages/items/ItemFormScreen';
import { createTrustItem } from '../../store/trust/items';
import { changePlan, usePlanState } from '../../store/trust/repository';
import { getActiveTrustedHelpers } from '../../store/trust/selectors';

const NewItemRoute = memo(() => {
  const plan = usePlanState();
  const save = async (values: IItemFormValues) => {
    await changePlan(current => {
      const result = createTrustItem(current.snapshot, {
        ...values,
        id: randomUUID(),
        now: new Date().toISOString()
      });
      if (!result.ok) throw new Error(result.reason);
      return { ...current, snapshot: result.snapshot };
    }, plan?.revision);
    router.replace('/items');
  };
  if (!plan) return null;
  return (
    <ItemFormScreen
      helperChoices={getActiveTrustedHelpers(plan.snapshot)}
      onBack={() => returnFromPlanScreen('/items')}
      onCreateHelper={() =>
        router.push({
          pathname: '/helpers/new',
          params: { returnTo: '/items/new' }
        })
      }
      onSubmit={save}
    />
  );
});
NewItemRoute.displayName = 'NewItemRoute';
export default NewItemRoute;
