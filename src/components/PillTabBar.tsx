import type { BottomTabBarProps } from 'expo-router/tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, F, radius } from '@/theme';
import { TAB_BAR_HEIGHT, tabBarBottom } from './tabBarMetrics';
import { ResumeBar } from './workout/LiveBars';

/**
 * Floating pill tab bar: one rounded capsule inset from the edges, five equal
 * icon + label tabs; the active tab is simply white, the rest tertiary grey.
 * Absolutely positioned so content scrolls underneath (screens reserve useTabBarSpace()).
 * The Resume-workout bar floats just above it.
 */
export function PillTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: tabBarBottom(insets.bottom) }]}>
      <View style={styles.inner}>
        <ResumeBar />
        <View style={styles.pill} accessibilityRole="tablist">
          {state.routes.map((route, i) => {
            const { options } = descriptors[route.key];
            const focused = state.index === i;
            const color = focused ? colors.selected : colors.textDim;
            const label = (options.title ?? route.name) as string;
            const onPress = () => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigateToTab(route.key);
            };
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]}>
                {options.tabBarIcon?.({ focused, color, size: 22 })}
                <Text style={[styles.label, { color }, focused && F.medium]} numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const glass = Platform.select({
  web: { backgroundColor: colors.tabBarGlass, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' } as object,
  default: { backgroundColor: colors.sheet },
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 14, alignItems: 'center', pointerEvents: 'box-none' } as object,
  inner: { width: '100%', maxWidth: 520, gap: 8, pointerEvents: 'box-none' } as object,
  pill: { flexDirection: 'row', height: TAB_BAR_HEIGHT, borderRadius: radius.pill, paddingHorizontal: 6, ...glass },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { ...F.regular, fontSize: 12 },
});
