import { changePlan, readPlan } from '../trust/repository';
import { reportSafe } from '../trust/schedule';

const isValidDate = (value: Date): boolean => Number.isFinite(value.getTime());

const toLocalDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

/**
 * 判断某次申报是否落在给定本地自然日。
 *
 * @param reportedAt - 最近一次正式申报时间。
 * @param now - 用于比较的当前时间，默认取当前设备时间。
 * @returns 同一本地自然日返回 `true`。
 */
export const isFormalReportForLocalDay = (
  reportedAt: string | null,
  now: Date = new Date()
): boolean => {
  if (!reportedAt || !isValidDate(now)) {
    return false;
  }

  const reportDate = new Date(reportedAt);

  if (!isValidDate(reportDate)) {
    return false;
  }

  return toLocalDateKey(reportDate) === toLocalDateKey(now);
};

export const loadLastFormalReportAt = async (): Promise<string | null> =>
  (await readPlan()).device.lastReportedAt;

export const saveLastFormalReportAt = async (
  reportedAt: string
): Promise<void> => {
  await changePlan(current => reportSafe(current, new Date(reportedAt)));
};

export const clearFormalReportSnapshot = async (): Promise<void> => {
  await changePlan(current => ({
    ...current,
    device: { ...current.device, lastReportedAt: null }
  }));
};
