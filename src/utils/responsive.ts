import { useWindowDimensions } from 'react-native';

export interface ResponsiveLayoutInfo {
  width: number;
  height: number;
  isCompact: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  contentMaxWidth: number;
  readableMaxWidth: number;
}

/**
 * Live viewport breakpoints that react immediately to mobile orientation changes,
 * tablet split-screen, and PC browser resizing.
 */
export function useResponsiveLayout(): ResponsiveLayoutInfo {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360;
  const isMobile = width < 768;
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;

  const contentMaxWidth = isDesktop ? 1080 : isTablet ? 760 : 560;
  const readableMaxWidth = isDesktop ? 860 : isTablet ? 720 : 560;

  return {
    width,
    height,
    isCompact,
    isMobile,
    isTablet,
    isDesktop,
    contentMaxWidth,
    readableMaxWidth,
  };
}

