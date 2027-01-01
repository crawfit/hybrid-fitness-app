import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Floating pill tab bar geometry, shared by PillTabBar and the screens that scroll under it. */
export const TAB_BAR_HEIGHT = 64;
/** distance from the screen bottom to the pill (above the home indicator) */
export const tabBarBottom = (insetBottom: number) => Math.max(insetBottom, 8) + 6;
/** clear space kept between the last row and the top of the pill */
const CLEARANCE = 32;
/** minimum reserved space (no safe-area inset) */
export const TAB_BAR_SPACE = 112;

/** Bottom padding a tab screen needs so its last row scrolls fully clear of the pill. */
export function useTabBarSpace() {
  const { bottom } = useSafeAreaInsets();
  return Math.max(TAB_BAR_SPACE, TAB_BAR_HEIGHT + tabBarBottom(bottom) + CLEARANCE);
}
