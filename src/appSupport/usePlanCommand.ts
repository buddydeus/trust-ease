import { useCallback, useRef } from 'react';

import { create } from 'zustand';

interface ICommandFeedback {
  message: 'failed' | 'stale' | null;
}

export const useCommandFeedback = create<ICommandFeedback>(() => ({
  message: null
}));

/** Run one submission at a time; the mounted form stays available on failure. */
export const usePlanCommand = () => {
  const busy = useRef(false);
  return useCallback(async (operation: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    useCommandFeedback.setState({ message: null });
    try {
      await operation();
    } catch (error) {
      const stale =
        error instanceof Error && error.message === 'plan-revision-conflict';
      useCommandFeedback.setState({ message: stale ? 'stale' : 'failed' });
    } finally {
      busy.current = false;
    }
  }, []);
};
