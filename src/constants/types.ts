/** 首页最近一次真实申报与有效事项统计。 */
export interface HomeSummary {
  activeItemCount: number;
  isReportedToday: boolean;
  lastReportedAt: string | null;
}
