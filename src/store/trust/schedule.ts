import type { IPlanState } from './repository';

const localDay = (time: Date): string =>
  [
    time.getFullYear(),
    String(time.getMonth() + 1).padStart(2, '0'),
    String(time.getDate()).padStart(2, '0')
  ].join('-');

const dayNumber = (date: string): number =>
  Date.parse(date + 'T00:00:00Z') / 86_400_000;

export const scheduleStatus = (state: IPlanState, now: Date) => {
  const { triggerPolicy: rule } = state.snapshot;
  const active =
    rule.confirmed === true &&
    rule.missingStateEnabled &&
    state.device.anchorDay !== null;
  const elapsed = active
    ? Math.max(0, dayNumber(localDay(now)) - dayNumber(state.device.anchorDay!))
    : 0;
  const missed = active
    ? Math.max(0, Math.floor((elapsed - 1) / rule.checkInIntervalDays))
    : 0;
  const next = state.device.anchorDay
    ? new Date(state.device.anchorDay + 'T00:00:00Z')
    : null;
  if (next) next.setUTCDate(next.getUTCDate() + rule.checkInIntervalDays);
  const dueDay =
    active && next && Number.isFinite(next.getTime())
      ? next.toISOString().slice(0, 10)
      : null;
  return {
    active,
    dueDay,
    due: active && elapsed >= rule.checkInIntervalDays,
    missed,
    thresholdReached: active && missed >= rule.missedCheckInThreshold
  };
};

export const reportSafe = (
  state: IPlanState,
  now: Date,
  fromWelcome = false
): IPlanState => {
  if (fromWelcome && state.device.hasSeenWelcome) return state;
  return {
    ...state,
    device: {
      ...state.device,
      hasSeenWelcome: state.device.hasSeenWelcome || fromWelcome,
      lastReportedAt: now.toISOString(),
      anchorDay: state.snapshot.triggerPolicy.missingStateEnabled
        ? localDay(now)
        : state.device.anchorDay
    }
  };
};

export const confirmRule = (
  state: IPlanState,
  days: number,
  threshold: number,
  now: Date
): IPlanState => {
  if (
    ![days, threshold].every(value => Number.isSafeInteger(value) && value > 0)
  ) {
    throw new Error('invalid-rule');
  }
  const old = state.snapshot.triggerPolicy;
  const restart = old.missingStateEnabled && old.checkInIntervalDays !== days;
  return {
    ...state,
    snapshot: {
      ...state.snapshot,
      triggerPolicy: {
        ...old,
        checkInIntervalDays: days,
        missedCheckInThreshold: threshold,
        confirmed: true,
        updatedAt: now.toISOString()
      }
    },
    device: restart
      ? { ...state.device, anchorDay: localDay(now) }
      : state.device
  };
};

export const setReminders = (
  state: IPlanState,
  enabled: boolean,
  now: Date
): IPlanState => {
  const old = state.snapshot.triggerPolicy;
  if (enabled && !old.confirmed) throw new Error('unconfirmed-rule');
  if (old.missingStateEnabled === enabled) return state;
  return {
    ...state,
    snapshot: {
      ...state.snapshot,
      triggerPolicy: {
        ...old,
        missingStateEnabled: enabled,
        updatedAt: now.toISOString()
      }
    },
    device: { ...state.device, anchorDay: enabled ? localDay(now) : null }
  };
};
