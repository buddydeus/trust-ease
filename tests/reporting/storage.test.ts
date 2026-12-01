import {
  clearFormalReportSnapshot,
  isFormalReportForLocalDay,
  loadLastFormalReportAt,
  saveLastFormalReportAt
} from '../../src/store/reporting/storage';

describe('reporting storage', () => {
  beforeEach(async () => {
    await clearFormalReportSnapshot();
  });

  test('defaults to no report when storage is empty', async () => {
    await expect(loadLastFormalReportAt()).resolves.toBeNull();
  });

  test('round-trips the last formal report timestamp', async () => {
    const reportedAt = '2026-06-15T09:30:00.000Z';

    await saveLastFormalReportAt(reportedAt);

    await expect(loadLastFormalReportAt()).resolves.toBe(reportedAt);
  });

  test('rejects invalid writes while preserving the last valid report', async () => {
    const valid = '2026-06-15T09:30:00.000Z';
    await saveLastFormalReportAt(valid);
    await expect(saveLastFormalReportAt('not-a-date')).rejects.toThrow();
    await expect(loadLastFormalReportAt()).resolves.toBe(valid);
  });

  test('checks formal reports by local calendar day', () => {
    const sameDayReportedAt = new Date(2026, 5, 15, 9, 30).toISOString();
    const previousDayReportedAt = new Date(2026, 5, 14, 21, 8).toISOString();

    expect(
      isFormalReportForLocalDay(sameDayReportedAt, new Date(2026, 5, 15, 20, 0))
    ).toBe(true);
    expect(
      isFormalReportForLocalDay(
        previousDayReportedAt,
        new Date(2026, 5, 15, 9, 0)
      )
    ).toBe(false);
  });

  test('clears the persisted formal report snapshot', async () => {
    await saveLastFormalReportAt('2026-06-15T09:30:00.000Z');

    await clearFormalReportSnapshot();

    await expect(loadLastFormalReportAt()).resolves.toBeNull();
  });
});
