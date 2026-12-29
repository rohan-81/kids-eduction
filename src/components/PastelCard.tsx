import React from 'react';
import { ViewStyle } from 'react-native';
import { ClayCard } from './clay/ClayCard';

interface PastelCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  backgroundColor?: string;
  onPress?: () => void;
  activeOpacity?: number;
  testID?: string;
}

/** Legacy card API, rendered as a Cloud Glass card. A custom backgroundColor still overrides the glass. */
export const PastelCard: React.FC<PastelCardProps> = ({
  children,
  style,
  backgroundColor,
  onPress,
  testID,
}) => (
  <ClayCard onPress={onPress} sound={false} style={[backgroundColor ? { backgroundColor } : null, style]} testID={testID}>
    {children}
  </ClayCard>
);
