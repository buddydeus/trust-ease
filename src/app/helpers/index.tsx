import { router } from 'expo-router';

import { memo, useMemo } from 'react';

import { returnFromPlanScreen } from '../../appSupport/returnFromPlanScreen';
import { usePlanCommand } from '../../appSupport/usePlanCommand';
import { useI18n } from '../../i18n';
import {
  HelpersScreen,
  type IHelpersScreenHelper
} from '../../pages/helpers/HelpersScreen';
import {
  archiveTrustedHelper,
  getActiveTrustedHelpers
} from '../../store/trust';
import { changePlan, usePlanState } from '../../store/trust/repository';

export interface IHelpersRouteProps {}

const HelpersRoute = memo<IHelpersRouteProps>(() => {
  const { getMessage } = useI18n();
  const plan = usePlanState();
  const snapshot = plan?.snapshot;
  const run = usePlanCommand();

  const copy = {
    title: getMessage('helpers.title'),
    createLabel: getMessage('helpers.createLabel'),
    emptyTitle: getMessage('helpers.emptyTitle'),
    emptyBody: getMessage('helpers.emptyBody'),
    localOnlyNotice: getMessage('helpers.localOnlyNotice'),
    editAction: getMessage('helpers.editAction'),
    archiveAction: getMessage('helpers.archiveAction'),
    ungroupedRelationship: getMessage('helpers.ungroupedRelationship'),
    groupCountLabel: getMessage('helpers.groupCountLabel'),
    contactMethodTypes: {
      phone: getMessage('helpers.contactType.phone'),
      email: getMessage('helpers.contactType.email')
    }
  };

  const helpers = useMemo<IHelpersScreenHelper[]>(
    () =>
      snapshot
        ? getActiveTrustedHelpers(snapshot).map(helper => ({
            id: helper.id,
            displayName: helper.displayName,
            relationship: helper.relationship,
            contactMethod: helper.contactMethod,
            contactMethods: helper.contactMethods,
            notes: helper.notes
          }))
        : [],
    [snapshot]
  );

  const handleCreateHelper = () => {
    router.push('/helpers/new' as never);
  };

  const handleEditHelper = (helperId: string) => {
    router.push({
      pathname: '/helpers/[id]',
      params: { id: helperId }
    } as never);
  };

  const handleArchiveHelper = (helperId: string) =>
    run(async () => {
      await changePlan(state => {
        const result = archiveTrustedHelper(
          state.snapshot,
          helperId,
          new Date().toISOString()
        );
        if (!result.ok) throw new Error(result.reason);
        return { ...state, snapshot: result.snapshot };
      }, plan?.revision);
    });

  return (
    <HelpersScreen
      copy={copy}
      helpers={helpers}
      onArchiveHelper={handleArchiveHelper}
      onBack={() => returnFromPlanScreen('/items')}
      onCreateHelper={handleCreateHelper}
      onEditHelper={handleEditHelper}
    />
  );
});

HelpersRoute.displayName = 'HelpersRoute';

export default HelpersRoute;
