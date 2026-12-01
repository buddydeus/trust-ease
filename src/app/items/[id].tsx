import { router, useLocalSearchParams } from 'expo-router';

import { memo, useState } from 'react';

import { returnFromPlanScreen } from '../../appSupport/returnFromPlanScreen';
import { AppScreen, AppText, BackButton } from '../../components';
import { useI18n } from '../../i18n';
import {
  ItemFormScreen,
  type IItemFormValues
} from '../../pages/items/ItemFormScreen';
import { updateTrustItem } from '../../store/trust/items';
import {
  changePlan,
  usePlanState,
  type IPlanState
} from '../../store/trust/repository';
import { getActiveTrustedHelpers } from '../../store/trust/selectors';

interface IEditItemProps {
  id: string;
  plan: IPlanState;
}

const EditItem = memo<IEditItemProps>(({ id, plan }) => {
  const { getMessage } = useI18n();
  const current = plan.snapshot.items.find(
    record => record.id === id && record.status === 'active'
  );
  const [original, setOriginal] = useState(current);
  const [formVersion, setFormVersion] = useState(0);
  if (!original)
    return (
      <AppScreen>
        <BackButton onPress={() => returnFromPlanScreen('/items')} />
        <AppText>{getMessage('plan.itemUnavailable')}</AppText>
      </AppScreen>
    );
  const save = async (values: IItemFormValues) => {
    await changePlan(current => {
      const latest = current.snapshot.items.find(
        entry => entry.id === original.id
      );
      if (
        !latest ||
        latest.status !== 'active' ||
        JSON.stringify(latest) !== JSON.stringify(original)
      ) {
        throw new Error('Item changed');
      }
      const result = updateTrustItem(current.snapshot, latest.id, {
        ...values,
        now: new Date().toISOString()
      });
      if (!result.ok) throw new Error(result.reason);
      return { ...current, snapshot: result.snapshot };
    }, plan.revision);
    router.replace('/items');
  };
  return (
    <ItemFormScreen
      key={formVersion}
      initialValues={original}
      onReload={() => {
        setOriginal(current);
        setFormVersion(value => value + 1);
      }}
      helperChoices={getActiveTrustedHelpers(plan.snapshot)}
      onSubmit={save}
      onBack={() => returnFromPlanScreen('/items')}
      onCreateHelper={() =>
        router.push({
          pathname: '/helpers/new',
          params: { returnTo: '/items/' + encodeURIComponent(original.id) }
        })
      }
    />
  );
});
EditItem.displayName = 'EditItem';

const EditItemRoute = memo(() => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = usePlanState();
  return plan ? <EditItem key={id} id={id} plan={plan} /> : null;
});
EditItemRoute.displayName = 'EditItemRoute';
export default EditItemRoute;
