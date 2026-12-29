import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { CloudIcon, CloudPressable, CloudText } from '../cloud';
import { cloudColors } from '../../theme/cloudTheme';

interface HomeSectionHeaderProps {
  title: string;
  /** "See all" link text; hidden when omitted. */
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Cloud Glass section title (H2 navy) with an optional indigo "See all" link. */
export const HomeSectionHeader: React.FC<HomeSectionHeaderProps> = ({ title, actionLabel, onAction, style }) => (
  <View style={[styles.row, style]}>
    <CloudText variant="h2" size={21} numberOfLines={1} style={styles.title}>
      {title}
    </CloudText>
    {actionLabel && onAction ? (
      <CloudPressable
        onPress={onAction}
        accessibilityRole="link"
        accessibilityLabel={actionLabel}
        hitSlop={8}
        style={styles.action}
      >
        <CloudText variant="bodyStrong" color={cloudColors.indigoBottom}>
          {actionLabel}
        </CloudText>
        <CloudIcon name="chevronRight" size={16} color={cloudColors.indigoBottom} />
      </CloudPressable>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  title: { flexShrink: 1 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 48,
    paddingLeft: 8,
  },
});
