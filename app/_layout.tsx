import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack, router, usePathname, useRootNavigationState } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationsProvider } from '@/contexts/NotificationsContext';
import { EmergencyModeProvider, useEmergencyMode } from '@/contexts/EmergencyModeContext';
import { OfficialReportsProvider } from '@/contexts/OfficialReportsContext';
import { EvacuationCheckinsProvider } from '@/contexts/EvacuationCheckinsContext';
import { ResidentAlertsProvider } from '@/contexts/ResidentAlertsContext';
import { OfficialAlertsProvider } from '@/contexts/OfficialAlertsContext';
import { OutboxSync } from '@/components/common/SyncStatus';
import { PushNotificationRouting } from '@/components/common/PushNotificationRouting';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

export const unstable_settings = { initialRouteName: 'index' };

function EmergencyModeRouting() {
  const { user, hasSessionLogin } = useAuth();
  const { active, freshness, selectedMode } = useEmergencyMode();
  const pathname = usePathname();
  const navigation = useRootNavigationState();
  const wasOfficial = useRef(false);

  useEffect(() => {
    if (!hasSessionLogin || user?.role !== 'RESIDENT') {
      wasOfficial.current = false;
      return;
    }
    if (!navigation?.key || freshness !== 'verified') return;
    const ended = wasOfficial.current && active === false;
    wasOfficial.current = active === true;
    if (active === true && pathname === '/home') {
      router.replace('/emergency/evacuation');
    } else if (ended && selectedMode === 'regular' && pathname.startsWith('/emergency/')) {
      router.replace('/(tabs)/home');
    }
  }, [active, freshness, hasSessionLogin, navigation?.key, pathname, selectedMode, user?.role]);

  return null;
}

function AppNavigation() {
  const { hasSessionLogin, user } = useAuth();
  return <Stack initialRouteName="index" screenOptions={{ headerShown: false }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={hasSessionLogin && Boolean(user)}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="official" />
      <Stack.Screen name="emergency" />
      <Stack.Screen name="alert-details" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="report-details" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
    </Stack.Protected>
  </Stack>;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  const [fontsLoaded] = useFonts({
    'Lexend-Light': require('../src/assets/fonts/Lexend-Light.ttf'),
    'Lexend-Regular': require('../src/assets/fonts/Lexend-Regular.ttf'),
    'Lexend-Medium': require('../src/assets/fonts/Lexend-Medium.ttf'),
    'Lexend-SemiBold': require('../src/assets/fonts/Lexend-SemiBold.ttf'),
    'Lexend-Bold': require('../src/assets/fonts/Lexend-Bold.ttf'),
    'Lexend-ExtraBold': require('../src/assets/fonts/Lexend-ExtraBold.ttf'),
  });

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AuthProvider>
          <OutboxSync />
          <EmergencyModeProvider>
            <NotificationsProvider>
              <OfficialReportsProvider>
                <OfficialAlertsProvider>
                  <EvacuationCheckinsProvider>
                    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                      <ResidentAlertsProvider>
                        <AppNavigation />
                        <EmergencyModeRouting />
                      </ResidentAlertsProvider>
                      <PushNotificationRouting />
                      <StatusBar style="auto" />
                    </ThemeProvider>
                  </EvacuationCheckinsProvider>
                </OfficialAlertsProvider>
              </OfficialReportsProvider>
            </NotificationsProvider>
          </EmergencyModeProvider>
        </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
