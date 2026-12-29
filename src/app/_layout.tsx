import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { PeekBackdropProvider } from '@/components/collector-peek';
import { colors } from '@/design';
import { OwnershipProvider } from '@/features/collection/ownership';
import { CollectorDockHost } from '@/features/collector/navigation';
import { SearchHistoryProvider } from '@/features/collector/search-history';
import { WishlistProvider } from '@/features/collector/wishlist';
import { TrackingProvider } from '@/features/tracking/store';

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.background, card: colors.background, text: colors.ink },
};

// Covers everything below, so the system can stop drawing it. iOS would put a plain card page behind an open card.
const sidePage = {
  presentation: Platform.OS === 'ios' ? 'fullScreenModal' : 'card',
  animation: 'none',
  gestureEnabled: false,
} as const;

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'Allo-Medium': require('@/assets/fonts/Allo-Medium.ttf'),
    'Allo-SemiBold': require('@/assets/fonts/Allo-SemiBold.ttf'),
    'Allo-Bold': require('@/assets/fonts/Allo-Bold.ttf'),
  });
  // A failed font must not keep anyone out of the app.
  const ready = fontsLoaded || fontError !== null;
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <ThemeProvider value={theme}>
        <WishlistProvider>
          <OwnershipProvider>
            <TrackingProvider>
              <SearchHistoryProvider>
                <PeekBackdropProvider>
                  <StatusBar style="dark" />
                  <CollectorDockHost>
                    <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: {backgroundColor: colors.background} }}>
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="search" options={{presentation: 'transparentModal', animation: 'none', gestureEnabled: false, contentStyle: {backgroundColor: 'transparent'}}} />
                      <Stack.Screen name="expansion/[id]" options={sidePage} />
                      <Stack.Screen name="expansion/insights/[id]" options={sidePage} />
                      <Stack.Screen name="artist/[id]" options={sidePage} />
                      <Stack.Screen name="pokemon/[id]" options={sidePage} />
                      <Stack.Screen name="card/[id]" options={{presentation: 'transparentModal', animation: 'none', gestureEnabled: false, contentStyle: {backgroundColor: 'transparent'}}} />
                      <Stack.Screen name="inspect/[id]" options={{presentation: 'fullScreenModal', animation: 'none', contentStyle: {backgroundColor: colors.backdrop}}} />
                    </Stack>
                  </CollectorDockHost>
                </PeekBackdropProvider>
              </SearchHistoryProvider>
            </TrackingProvider>
          </OwnershipProvider>
        </WishlistProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
