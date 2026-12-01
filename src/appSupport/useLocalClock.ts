import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Refresh at local midnight and whenever the app returns from the background. */
export const useLocalClock = (): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      const next = new Date(current);
      next.setHours(24, 0, 0, 0);
      timer = setTimeout(
        refresh,
        Math.max(1, next.getTime() - current.getTime())
      );
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return now;
};
