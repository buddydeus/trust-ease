import { memo } from 'react';

import { appTheme } from '../../theme';
import {
  ActionButton,
  ActionLabel
} from '../trigger-state/trigger-state.styled';

interface IPlanButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
}

export const PlanButton = memo<IPlanButtonProps>(
  ({ label, onPress, disabled, selected }) => (
    <ActionButton
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled), selected }}
      disabled={disabled}
      style={{
        opacity: disabled ? 0.5 : 1,
        ...(selected
          ? {
              backgroundColor: appTheme.color.accentSoft,
              borderColor: appTheme.color.accent
            }
          : {})
      }}
      onPress={onPress}
    >
      <ActionLabel>{label}</ActionLabel>
    </ActionButton>
  )
);
PlanButton.displayName = 'PlanButton';
