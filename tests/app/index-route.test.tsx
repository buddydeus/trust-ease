import React from 'react';
import { render, screen } from '../support/render-app';

jest.mock('../../src/store/trust/repository', () => ({
  usePlanState: jest.fn()
}));

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require('react-native');
    return <Text>{href}</Text>;
  }
}));

import { usePlanState } from '../../src/store/trust/repository';
import { createDefaultTrustDataSnapshot } from '../../src/store/trust/defaults';
import IndexRoute from '../../src/app/index';

test.each([
  [false, false, null, '/welcome'],
  [true, false, null, '/(tabs)/home'],
  [true, true, '2026-06-15', '/(tabs)/home'],
  [true, true, '2026-06-12', '/report']
] as const)(
  'routes welcome=%s enabled=%s anchor=%s to %s',
  (seen, enabled, anchorDay, href) => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 5, 15, 12));
    try {
      const snapshot = createDefaultTrustDataSnapshot();
      Object.assign(snapshot.triggerPolicy, {
        confirmed: enabled,
        missingStateEnabled: enabled,
        checkInIntervalDays: 3
      });
      jest.mocked(usePlanState).mockReturnValue({
        snapshot,
        revision: 1,
        device: { hasSeenWelcome: seen, lastReportedAt: null, anchorDay }
      });
      render(<IndexRoute />);
      expect(screen.getByText(href)).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  }
);
