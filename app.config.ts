import type { ExpoConfig } from 'expo/config';

// EXPO_PUBLIC_BASE_URL is set by the GitHub Pages workflow (e.g. "/hybrid-fitness-app").
// Locally it is empty so the app is served from "/".
const baseUrl = process.env.EXPO_PUBLIC_BASE_URL ?? '';

const config: ExpoConfig = {
  name: 'Hybrid Fitness',
  slug: 'hybrid-fitness',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'hybridfitness',
  userInterfaceStyle: 'dark',
  backgroundColor: '#000000',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.ajcraw.hybridfitness',
  },
  android: {
    package: 'com.ajcraw.hybridfitness',
    adaptiveIcon: {
      backgroundColor: '#000000',
      foregroundImage: './assets/images/android-icon-foreground.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    bundler: 'metro',
    favicon: './assets/images/favicon.png',
    name: 'Hybrid Fitness',
    shortName: 'Hybrid',
    themeColor: '#000000',
    backgroundColor: '#000000',
  },
  plugins: ['expo-router', ['expo-camera', { cameraPermission: 'Hybrid Fitness uses the camera to scan food barcodes.', recordAudioAndroid: false }]],
  experiments: {
    typedRoutes: false,
    baseUrl: baseUrl || undefined,
  },
};

export default config;
