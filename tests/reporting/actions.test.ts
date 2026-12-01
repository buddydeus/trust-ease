import {
  applyFormalReport,
  loadFormalReportState
} from '../../src/store/reporting/actions';
import { readPlan } from '../../src/store/trust/repository';

test('welcome and subsequent check-ins update the same committed device record', async () => {
  const started = new Date(2026, 5, 15, 9, 30);
  const later = new Date(2026, 5, 16, 9, 30);
  await applyFormalReport(started.toISOString(), true);
  expect((await readPlan()).device).toMatchObject({
    hasSeenWelcome: true,
    lastReportedAt: started.toISOString(),
    anchorDay: null
  });
  await applyFormalReport(later.toISOString());
  expect((await readPlan()).device.lastReportedAt).toBe(later.toISOString());
});

test('restores the real timestamp and evaluates it against the requested local day', async () => {
  const now = new Date(2026, 5, 15, 9, 30);
  await applyFormalReport(now.toISOString());
  await expect(loadFormalReportState(now)).resolves.toEqual({
    lastReportedAt: now.toISOString(),
    isReportedToday: true
  });
  await expect(loadFormalReportState(new Date(2026, 5, 16))).resolves.toEqual({
    lastReportedAt: now.toISOString(),
    isReportedToday: false
  });
});
