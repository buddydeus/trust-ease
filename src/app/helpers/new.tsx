import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, type Href } from 'expo-router';

import { memo } from 'react';

import { returnFromPlanScreen } from '../../appSupport/returnFromPlanScreen';
import { usePlanCommand } from '../../appSupport/usePlanCommand';
import { useI18n } from '../../i18n';
import {
  HelperFormScreen,
  type IHelperFormValues
} from '../../pages/helpers/HelperFormScreen';
import { createTrustedHelper } from '../../store/trust';
import { changePlan } from '../../store/trust/repository';

export interface INewHelperRouteProps {}

const resolveReturnTo = (value: string | string[] | undefined): Href => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  return rawValue && /^\/items\/[\w-]+$/u.test(rawValue)
    ? (rawValue as Href)
    : '/helpers';
};

const NewHelperRoute = memo<INewHelperRouteProps>(() => {
  const { getMessage } = useI18n();
  const run = usePlanCommand();
  const params = useLocalSearchParams();
  const returnTo = resolveReturnTo(params.returnTo);

  const copy = {
    title: getMessage('helpers.formTitle'),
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

  const handleSubmit = (values: IHelperFormValues) =>
    run(async () => {
      const now = new Date().toISOString();
      const id = randomUUID();
      await changePlan(state => {
        const result = createTrustedHelper(state.snapshot, {
          ...values,
          id,
          now
        });
        if (!result.ok) throw new Error(result.reason);
        return { ...state, snapshot: result.snapshot };
      });
      returnFromPlanScreen(returnTo);
    });

  return (
    <HelperFormScreen
      copy={copy}
      onBack={() => returnFromPlanScreen(returnTo)}
      onSubmit={handleSubmit}
    />
  );
});

NewHelperRoute.displayName = 'NewHelperRoute';

export default NewHelperRoute;
