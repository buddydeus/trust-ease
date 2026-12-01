import { Pressable, View } from 'react-native';

import styled from 'styled-components/native';

import { AppCard, AppText } from '../../components';
import { CardTitleText } from '../../theme';

export const PolicySummaryCard = styled(AppCard)`
  margin-top: 18px;
  background-color: ${p => p.theme.color.accentSoft};
`;

export const PolicyCurrentValue = styled(CardTitleText)`
  margin-top: 8px;
`;

export const ActionGrid = styled(View)`
  margin-top: 16px;
  gap: 10px;
`;

export const ActionButton = styled(Pressable)`
  min-height: 48px;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  border-width: 1px;
  border-color: ${p => p.theme.color.border};
  background-color: ${p => p.theme.color.card};
`;

export const ActionLabel = styled(AppText)`
  font-size: 14px;
  font-weight: 600;
  color: ${p => p.theme.color.accent};
`;
