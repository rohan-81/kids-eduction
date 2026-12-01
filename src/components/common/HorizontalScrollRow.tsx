import React, { useEffect } from 'react';
import {
  Platform,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { webDomProps, webStyle } from '../../utils/webStyle';

const HIDE_SCROLLBAR_STYLE_ID = 'kidszone-hide-horizontal-scrollbar';

export interface HorizontalScrollRowProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  nestedScrollEnabled?: boolean;
  directionalLockEnabled?: boolean;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  showsHorizontalScrollIndicator?: boolean;
  scrollEventThrottle?: number;
}

/**
 * Horizontal scrollable row: on web renders a CSS `overflowX: 'auto'` View to avoid
 * React Native Web's nested ScrollView responder-rejection warning, while on native it
 * renders a horizontal `<ScrollView>` with `nestedScrollEnabled` support.
 */
export const HorizontalScrollRow: React.FC<HorizontalScrollRowProps> = ({
  children,
  style,
  contentContainerStyle,
  nestedScrollEnabled = true,
  directionalLockEnabled = true,
  keyboardShouldPersistTaps = 'handled',
  showsHorizontalScrollIndicator = false,
  scrollEventThrottle,
}) => {
  useEffect(() => {
    if (Platform.OS === 'web' && !showsHorizontalScrollIndicator && typeof document !== 'undefined') {
      if (!document.getElementById(HIDE_SCROLLBAR_STYLE_ID)) {
        const el = document.createElement('style');
        el.id = HIDE_SCROLLBAR_STYLE_ID;
        el.textContent = '[data-hide-scrollbar="true"]::-webkit-scrollbar { display: none; width: 0; height: 0; }';
        document.head.appendChild(el);
      }
    }
  }, [showsHorizontalScrollIndicator]);

  if (Platform.OS === 'web') {
    const hideBarProps = !showsHorizontalScrollIndicator
      ? webDomProps({ 'data-hide-scrollbar': 'true' })
      : {};
    return (
      <View
        {...hideBarProps}
        style={[
          // A horizontal ScrollView lays its children out in a row; the web fallback must too.
          { flexDirection: 'row', flexWrap: 'nowrap', width: '100%', alignItems: 'flex-start' },
          style,
          contentContainerStyle,
          webStyle({
            overflowX: 'auto',
            overflowY: 'hidden',
            ...(showsHorizontalScrollIndicator
              ? {}
              : { scrollbarWidth: 'none', msOverflowStyle: 'none' }),
          }),
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
      style={style}
      contentContainerStyle={contentContainerStyle}
      nestedScrollEnabled={nestedScrollEnabled}
      directionalLockEnabled={directionalLockEnabled}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      scrollEventThrottle={scrollEventThrottle}
    >
      {children}
    </ScrollView>
  );
};

