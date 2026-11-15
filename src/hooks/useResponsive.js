import { useWindowDimensions } from 'react-native';

export function useResponsive() {
  const dimensions = useWindowDimensions();
  // On web, accurately sync with actual browser viewport width (supports Chrome DevTools device mode)
  const width =
    typeof window !== 'undefined' && window.innerWidth
      ? window.innerWidth
      : dimensions.width;
  const height =
    typeof window !== 'undefined' && window.innerHeight
      ? window.innerHeight
      : dimensions.height;

  const isMobile = width <= 500;
  const isTablet = width > 500 && width < 1024;
  const isDesktop = width >= 1024;

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isLandscape: width > height,
  };
}

