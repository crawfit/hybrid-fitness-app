import type { BottomTabBarProps } from 'expo-router/tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, F, palette } from '@/theme';
import { ResumeBar } from './workout/LiveBars';

/**
 * Floating "Liquid Glass" pill tab bar (Strava iOS 26 style): one rounded capsule
 * inset from the edges, five equal icon+label tabs, active tab in the brand red on
 * a darker inner capsule. Absolutely positioned so content scrolls underneath
 * (screens reserve TAB_BAR_SPACE). The Resume-workout bar floats just above it.
 */
export function PillTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 8) + 6 }]}>
      <View style={styles.inner}>
        <ResumeBar />
        <View style={styles.pill} accessibilityRole="tablist">
          {state.routes.map((route, i) => {
            const { options } = descriptors[route.key];
            const focused = state.index === i;
            const color = focused ? colors.red : colors.textDim;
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
                style={({ pressed }) => [styles.tab, focused && styles.tabActive, pressed && { opacity: 0.7 }]}>
                {options.tabBarIcon?.({ focused, color, size: 22 })}
                <Text style={[styles.label, { color }]} numberOfLines={1}>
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
  web: { backgroundColor: 'rgba(33,33,32,0.82)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', boxShadow: '0 8px 24px rgba(0,0,0,0.45)' } as object,
  default: { backgroundColor: palette.surface2, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 14, alignItems: 'center', pointerEvents: 'box-none' } as object,
  inner: { width: '100%', maxWidth: 520, gap: 8, pointerEvents: 'box-none' } as object,
  pill: { flexDirection: 'row', height: 64, borderRadius: 32, padding: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', ...glass },
  tab: { flex: 1, borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabActive: { backgroundColor: 'rgba(255,255,255,0.08)' },
  label: { ...F.semibold, fontSize: 10, letterSpacing: 0.2 },
});
