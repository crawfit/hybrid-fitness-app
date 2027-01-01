import { useFonts } from 'expo-font';
import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/state';
import { colors, F, FONT_FILES } from '@/theme';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.text, text: colors.text, border: colors.hairline, notification: colors.text },
};

/** Strava-style circular outline back button for pushed screens. */
function BackButton() {
  if (!router.canGoBack()) return null;
  return (
    <Pressable onPress={() => router.back()} accessibilityLabel="Back" style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginLeft: 4 }, pressed && { opacity: 0.6 }]}>
      <Icon name="chevron-back" size={20} color={colors.text} />
    </Pressable>
  );
}

export default function RootLayout() {
  // DM Sans (bundled); render nothing until it is ready so text never flashes in a fallback face.
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <SessionProvider>
          <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerTitleStyle: { color: colors.text, ...F.semibold, fontSize: 17 },
                headerTitleAlign: 'center',
                headerShadowVisible: false,
                headerBackVisible: false,
                headerLeft: () => <BackButton />,
                contentStyle: { backgroundColor: colors.bg },
              }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="sign-in" options={{ headerShown: false }} />
              <Stack.Screen name="(client)" options={{ headerShown: false }} />
              <Stack.Screen name="coach/index" options={{ headerShown: false }} />
              <Stack.Screen name="workout/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="workout/overview" options={{ headerShown: false }} />
              <Stack.Screen name="workout/log" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
              <Stack.Screen name="workout/add-exercise" options={{ title: 'Add exercise', presentation: 'modal' }} />
              <Stack.Screen name="workout/save" options={{ title: 'Save workout' }} />
              <Stack.Screen name="workout/complete" options={{ title: 'Workout' }} />
              <Stack.Screen name="workout/history" options={{ title: 'History' }} />
              <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
              <Stack.Screen name="run-session/[id]" options={{ title: 'Run' }} />
              <Stack.Screen name="ranks" options={{ title: 'Ranks' }} />
              <Stack.Screen name="run-summary" options={{ title: 'Run summary' }} />
              <Stack.Screen name="routine/[id]" options={{ title: 'Routine', gestureEnabled: false }} />
              <Stack.Screen name="routine/explore" options={{ title: 'Explore' }} />
              <Stack.Screen name="share" options={{ title: 'Share', presentation: 'modal' }} />
            </Stack>
          </View>
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
