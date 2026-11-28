import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/state';
import { colors, font, fontFamily } from '@/theme';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.text, text: colors.text, border: colors.hairline, notification: colors.red },
};

export default function RootLayout() {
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
                headerTitleStyle: { color: colors.text, fontWeight: font.semibold, fontSize: 17, fontFamily },
                headerShadowVisible: false,
                headerBackButtonDisplayMode: 'minimal',
                contentStyle: { backgroundColor: colors.bg },
              }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="sign-in" options={{ headerShown: false }} />
              <Stack.Screen name="(client)" options={{ headerShown: false }} />
              <Stack.Screen name="coach/index" options={{ headerShown: false }} />
              <Stack.Screen name="workout/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="workout/log" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
              <Stack.Screen name="workout/add-exercise" options={{ title: 'Add Exercise', presentation: 'modal' }} />
              <Stack.Screen name="workout/save" options={{ title: 'Save Workout' }} />
              <Stack.Screen name="workout/complete" options={{ title: 'Workout' }} />
              <Stack.Screen name="workout/history" options={{ title: 'History' }} />
              <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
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
