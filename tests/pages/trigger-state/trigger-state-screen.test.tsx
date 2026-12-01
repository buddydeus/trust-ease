import { fireEvent, render, screen, waitFor } from '../../support/render-app';
import { TriggerStateScreen } from '../../../src/pages/trigger-state/TriggerStateScreen';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';

const policy = createDefaultTrustDataSnapshot().triggerPolicy;

test('rule edits stay local until explicitly confirmed; positive whole numbers only', async () => {
  const save = jest.fn();
  render(
    <TriggerStateScreen
      policy={policy}
      onConfirm={save}
      onToggle={jest.fn()}
      onBack={jest.fn()}
    />
  );
  const period = screen.getByLabelText('报平安周期（天）');
  fireEvent.changeText(period, '1.5');
  fireEvent.press(screen.getByText('确认规则'));
  expect(save).not.toHaveBeenCalled();
  expect(screen.getByText('请输入大于零的整数。')).toBeTruthy();
  fireEvent.changeText(period, '7');
  expect(save).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('确认规则'));
  await waitFor(() => expect(save).toHaveBeenCalledWith(7, 3, false));
});

test('unconfirmed rules can be explicitly confirmed and enabled together', async () => {
  const save = jest.fn();
  render(
    <TriggerStateScreen
      policy={policy}
      onConfirm={save}
      onToggle={jest.fn()}
      onBack={jest.fn()}
    />
  );
  fireEvent.press(screen.getByText('确认并启用'));
  await waitFor(() => expect(save).toHaveBeenCalledWith(1, 3, true));
});

test('cancelled edits retain original policy and can be paused independently', async () => {
  const save = jest.fn();
  const toggle = jest.fn();
  render(
    <TriggerStateScreen
      policy={{ ...policy, confirmed: true, missingStateEnabled: true }}
      onConfirm={save}
      onToggle={toggle}
      onBack={jest.fn()}
    />
  );
  fireEvent.press(screen.getByText('编辑规则'));
  fireEvent.changeText(screen.getByLabelText('报平安周期（天）'), '7');
  fireEvent.press(screen.getByText('取消编辑'));
  expect(save).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('暂停提醒'));
  await waitFor(() => expect(toggle).toHaveBeenCalledWith(false));
});
