import { changePlan, readPlan } from '../trust/repository';

export const loadHasSeenWelcome = async (): Promise<boolean> =>
  (await readPlan()).device.hasSeenWelcome;

export const saveHasSeenWelcome = async (value: boolean): Promise<void> => {
  await changePlan(current => ({
    ...current,
    device: { ...current.device, hasSeenWelcome: value }
  }));
};
