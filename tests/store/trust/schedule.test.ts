import { createDefaultTrustDataSnapshot } from '../../../src/store/trust/defaults';
import type { IPlanState } from '../../../src/store/trust/repository';
import * as rules from '../../../src/store/trust/schedule';

const day = (offset: number) => new Date(2026, 10, 30 + offset, 10);
const initial = (): IPlanState => ({
  snapshot: createDefaultTrustDataSnapshot(),
  device: { hasSeenWelcome: false, lastReportedAt: null, anchorDay: null },
  revision: 0
});

test('first welcome records one real report and paused reminders allow early reporting', () => {
  const entered = rules.reportSafe(initial(), day(0), true);
  expect(entered.device.lastReportedAt).toBe(day(0).toISOString());
  expect(rules.reportSafe(entered, day(1), true)).toBe(entered);
  expect(rules.scheduleStatus(entered, day(4)).due).toBe(false);
});
test('count only complete missed due dates and preserve the real report when enabling', () => {
  let plan = rules.reportSafe(initial(), day(0));
  plan = rules.confirmRule(plan, 3, 2, day(0));
  plan = rules.setReminders(plan, true, day(4));
  expect(plan.device.lastReportedAt).toBe(day(0).toISOString());
  for (const [offset, due, missed] of [
    [6, false, 0],
    [7, true, 0],
    [8, true, 1],
    [10, true, 1],
    [11, true, 2]
  ] as const) {
    expect(rules.scheduleStatus(plan, day(offset))).toMatchObject({
      due,
      missed
    });
  }
  expect(rules.scheduleStatus(plan, day(11)).thresholdReached).toBe(true);
  expect(
    rules.scheduleStatus(rules.reportSafe(plan, day(11)), day(11)).missed
  ).toBe(0);
});
test('confirming a threshold preserves the anchor, confirming a new interval restarts today', () => {
  const state = rules.setReminders(
    rules.confirmRule(initial(), 3, 3, day(0)),
    true,
    day(0)
  );
  const threshold = rules.confirmRule(state, 3, 2, day(7));
  expect(rules.scheduleStatus(threshold, day(7))).toMatchObject({
    missed: 2,
    thresholdReached: true
  });
  const shorter = rules.confirmRule(threshold, 1, 2, day(7));
  expect(rules.scheduleStatus(shorter, day(8))).toMatchObject({
    due: true,
    missed: 0
  });
  const paused = rules.setReminders(shorter, false, day(8));
  expect(rules.scheduleStatus(paused, day(40)).due).toBe(false);
  const resumed = rules.setReminders(paused, true, day(40));
  expect(resumed.device.lastReportedAt).toBe(null);
  expect(rules.scheduleStatus(resumed, day(41))).toMatchObject({
    due: true,
    missed: 0
  });
});
test('requires confirmed positive integer rules to enable reminders', () => {
  expect(() => rules.setReminders(initial(), true, day(0))).toThrow();
  expect(() => rules.confirmRule(initial(), 1.5, 1, day(0))).toThrow();
});

test.each([
  [2, 7],
  [9, 31]
])('uses civil days across local clock changes (month=%i)', (month, date) => {
  const prior = new Date(2026, month, date, 23, 55);
  const plan = rules.setReminders(
    rules.confirmRule(initial(), 1, 2, prior),
    true,
    prior
  );
  const tomorrow = new Date(2026, month, date + 1, 0, 5);
  const after = new Date(2026, month, date + 2, 0, 5);
  expect(rules.scheduleStatus(plan, tomorrow)).toMatchObject({
    due: true,
    missed: 0
  });
  expect(rules.scheduleStatus(plan, after)).toMatchObject({
    due: true,
    missed: 1
  });
});
