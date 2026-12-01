import { fireEvent, render, screen } from '../../support/render-app';
import { RehearsalScreen } from '../../../src/pages/plan/RehearsalScreen';
import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import type {
  ITrustedHelper,
  ITrustItem
} from '../../../src/store/trust/types';

const base = createDefaultTrustDataSnapshot();
const record = { status: 'active' as const, createdAt: '', updatedAt: '' };
const helper = (id: string): ITrustedHelper => ({
  ...record,
  id,
  displayName: id,
  relationship: '',
  contactMethod: '',
  notes: ''
});
const item = (id: string, helperId: string): ITrustItem => ({
  ...record,
  id,
  title: id,
  kind: 'offline',
  summary: 'instructions-' + id,
  helperIds: [helperId]
});
const plan = {
  ...base,
  helpers: [helper('Alex'), helper('Sam')],
  items: [item('Keys', 'Alex'), item('Cat', 'Sam')],
  triggerPolicy: { ...base.triggerPolicy, confirmed: true }
};

test('walks through each local preview, filters the last step by contact and allows exit', () => {
  const complete = jest.fn();
  const exit = jest.fn();
  render(
    <RehearsalScreen
      snapshot={plan}
      showResult={false}
      onFinish={complete}
      onExit={exit}
    />
  );
  for (const title of ['模拟漏报', '本人提醒预览', '联系人核实预览']) {
    expect(screen.getByText(title)).toBeTruthy();
    fireEvent.press(screen.getByText('下一步'));
  }
  expect(complete).toHaveBeenCalledTimes(1);
  expect(screen.getByText('instructions-Keys')).toBeTruthy();
  expect(screen.queryByText('instructions-Cat')).toBeNull();
  fireEvent.press(screen.getByText('Sam'));
  expect(screen.queryByText('instructions-Keys')).toBeNull();
  expect(screen.getByText('instructions-Cat')).toBeTruthy();
  fireEvent.press(screen.getByText('返回预案'));
  expect(exit).toHaveBeenCalledTimes(1);
});

test('exit before reaching instructions produces no result', () => {
  const complete = jest.fn();
  const exit = jest.fn();
  render(
    <RehearsalScreen
      snapshot={plan}
      showResult={false}
      onFinish={complete}
      onExit={exit}
    />
  );
  fireEvent.press(screen.getByText('返回预案'));
  expect(complete).not.toHaveBeenCalled();
  expect(exit).toHaveBeenCalledTimes(1);
});
