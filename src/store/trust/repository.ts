import { openDatabaseAsync } from 'expo-sqlite';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { type IPlanState, createPlanRepository } from './database';

export { PlanRevisionConflictError, type IPlanState } from './database';

const useCommitted = create<{ state: IPlanState | null }>(() => ({
  state: null
}));

const repository = createPlanRepository(
  () => openDatabaseAsync('trust-ease.db'),
  AsyncStorage,
  state => {
    if (useCommitted.getState().state?.revision !== state.revision)
      useCommitted.setState({ state });
  }
);

export const { readPlan, changePlan } = repository;
export const usePlanState = (): IPlanState | null =>
  useCommitted(value => value.state);
