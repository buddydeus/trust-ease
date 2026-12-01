import { Redirect, useLocalSearchParams } from 'expo-router';

import { memo, useState } from 'react';

import { returnFromPlanScreen } from '../../appSupport/returnFromPlanScreen';
import {
  usePlanCommand,
  useCommandFeedback
} from '../../appSupport/usePlanCommand';
import { useI18n } from '../../i18n';
import {
  HelperFormScreen,
  type IHelperFormValues
} from '../../pages/helpers/HelperFormScreen';
import { updateTrustedHelper } from '../../store/trust';
import {
  changePlan,
  usePlanState,
  PlanRevisionConflictError
} from '../../store/trust/repository';

export interface IEditHelperRouteParams {
  id?: string | string[];
}

export interface IEditHelperRouteProps {}

const resolveRouteHelperId = (
  params: IEditHelperRouteParams
): string | null => {
  if (Array.isArray(params.id)) {
    return params.id[0] ?? null;
  }

  return params.id ?? null;
};

const EditHelperRoute = memo<IEditHelperRouteProps>(() => {
  const { getMessage } = useI18n();
  const params = useLocalSearchParams();
  const helperId = resolveRouteHelperId({ id: params.id });
  const live = usePlanState();
  const run = usePlanCommand();
  const [baseline, setBaseline] = useState(live);
  const [conflict, setConflict] = useState(false);

  const copy = {
    title: getMessage('helpers.editFormTitle'),
    displayNameLabel: getMessage('helpers.displayNameLabel'),
    displayNamePlaceholder: getMessage('helpers.displayNamePlaceholder'),
    relationshipLabel: getMessage('helpers.relationshipLabel'),
    relationshipPlaceholder: getMessage('helpers.relationshipPlaceholder'),
    relationshipSelectPlaceholder: getMessage(
      'helpers.relationshipSelectPlaceholder'
    ),
    relationshipOptions: [
      getMessage('helpers.relationship.family'),
      getMessage('helpers.relationship.friend'),
      getMessage('helpers.relationship.trusted'),
      getMessage('helpers.relationship.special')
    ],
    contactMethodLabel: getMessage('helpers.contactMethodLabel'),
    contactMethodPlaceholder: getMessage('helpers.contactMethodPlaceholder'),
    contactMethodTypes: [
      { type: 'phone', label: getMessage('helpers.contactType.phone') },
      { type: 'email', label: getMessage('helpers.contactType.email') }
    ],
    addContactMethodAction: getMessage('helpers.addContactMethodAction'),
    removeContactMethodAction: getMessage('helpers.removeContactMethodAction'),
    notesLabel: getMessage('helpers.notesLabel'),
    notesPlaceholder: getMessage('helpers.notesPlaceholder'),
    localOnlyNotice: getMessage('helpers.localOnlyNotice'),
    saveAction: getMessage('helpers.saveAction'),
    displayNameRequired: getMessage('helpers.displayNameRequired'),
    contactMethodRequired: getMessage('helpers.contactMethodRequired')
  };

  const currentHelper = baseline?.snapshot.helpers.find(
    helper => helper.id === helperId
  );
  if (!currentHelper || currentHelper.status === 'archived')
    return <Redirect href={'/helpers' as never} />;
  const initialValues = currentHelper
    ? {
        displayName: currentHelper.displayName,
        relationship: currentHelper.relationship,
        contactMethod: currentHelper.contactMethod,
        contactMethods: currentHelper.contactMethods,
        notes: currentHelper.notes
      }
    : void 0;

  const handleSubmit = (values: IHelperFormValues) =>
    run(async () => {
      if (!helperId || !baseline) return;
      await changePlan(state => {
        const latest = state.snapshot.helpers.find(
          helper => helper.id === helperId
        );
        if (JSON.stringify(latest) !== JSON.stringify(currentHelper)) {
          setConflict(true);
          throw new PlanRevisionConflictError();
        }
        const result = updateTrustedHelper(state.snapshot, helperId, {
          ...values,
          now: new Date().toISOString()
        });
        if (!result.ok) throw new Error(result.reason);
        return { ...state, snapshot: result.snapshot };
      });
      returnFromPlanScreen('/helpers');
    });

  return (
    <HelperFormScreen
      copy={copy}
      initialValues={initialValues}
      onBack={() => returnFromPlanScreen('/helpers')}
      onReload={
        conflict
          ? () => {
              setBaseline(live);
              setConflict(false);
              useCommandFeedback.setState({ message: null });
            }
          : void 0
      }
      onSubmit={handleSubmit}
    />
  );
});

EditHelperRoute.displayName = 'EditHelperRoute';

export default EditHelperRoute;
