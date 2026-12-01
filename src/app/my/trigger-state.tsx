import { memo, useRef } from 'react';

import { returnFromPlanScreen } from '../../appSupport/returnFromPlanScreen';
import { TriggerStateScreen } from '../../pages/trigger-state/TriggerStateScreen';
import {
  changePlan,
  usePlanState,
  type IPlanState
} from '../../store/trust/repository';
import { confirmRule, setReminders } from '../../store/trust/schedule';

interface IRuleEditorProps {
  plan: IPlanState;
}
const RuleEditor = memo<IRuleEditorProps>(({ plan }) => {
  const editRevision = useRef(plan.revision);
  const confirm = async (days: number, threshold: number, enable: boolean) => {
    const now = new Date();
    const committed = await changePlan(current => {
      const updated = confirmRule(current, days, threshold, now);
      return enable ? setReminders(updated, true, now) : updated;
    }, editRevision.current);
    editRevision.current = committed.revision;
  };
  const toggle = async (enabled: boolean) => {
    const committed = await changePlan(
      current => setReminders(current, enabled, new Date()),
      plan.revision
    );
    editRevision.current = committed.revision;
  };
  return (
    <TriggerStateScreen
      policy={plan.snapshot.triggerPolicy}
      onEdit={() => {
        editRevision.current = plan.revision;
      }}
      onConfirm={confirm}
      onToggle={toggle}
      onBack={() => returnFromPlanScreen('/items')}
    />
  );
});
RuleEditor.displayName = 'RuleEditor';

const TriggerStateRoute = memo(() => {
  const plan = usePlanState();
  return plan ? <RuleEditor plan={plan} /> : null;
});
TriggerStateRoute.displayName = 'TriggerStateRoute';
export default TriggerStateRoute;
