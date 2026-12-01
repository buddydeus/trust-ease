import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import { getRehearsalItems } from '../../../src/store/trust/triggerPolicy';
import type { ITrustDataSnapshot } from '../../../src/store/trust/types';

const item = {
  id: 'keys',
  title: 'Keys',
  status: 'active' as const,
  kind: 'offline' as const,
  createdAt: '',
  updatedAt: '',
  summary: 'Call first',
  helperIds: ['alex', 'retired']
};
const helper = {
  id: 'alex',
  displayName: 'Alex',
  relationship: '',
  contactMethod: '',
  notes: '',
  status: 'active' as const,
  createdAt: '',
  updatedAt: ''
};
const plan: ITrustDataSnapshot = {
  ...createDefaultTrustDataSnapshot(),
  items: [
    item,
    { ...item, id: 'archived', status: 'archived' },
    { ...item, id: 'other', helperIds: ['sam'] }
  ],
  helpers: [helper, { ...helper, id: 'retired', status: 'archived' }]
};

test('shows only active items assigned to the selected active contact', () => {
  expect(getRehearsalItems(plan, 'alex')).toEqual([item]);
  expect(getRehearsalItems(plan, 'retired')).toEqual([]);
  expect(getRehearsalItems(plan, 'sam')).toEqual([]);
});
