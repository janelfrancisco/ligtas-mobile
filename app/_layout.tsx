import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationsProvider } from '@/contexts/NotificationsContext';
import { EmergencyModeProvider } from '@/contexts/EmergencyModeContext';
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
      <AuthProvider>
        <LanguageProvider>
          <OutboxSync />
          <EmergencyModeProvider>
            <NotificationsProvider>
              <OfficialReportsProvider>
                <OfficialAlertsProvider>
                  <EvacuationCheckinsProvider>
                    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                      <ResidentAlertsProvider>
                        <AppNavigation />
                      </ResidentAlertsProvider>
                      <PushNotificationRouting />
                      <StatusBar style="auto" />
                    </ThemeProvider>
                  </EvacuationCheckinsProvider>
                </OfficialAlertsProvider>
              </OfficialReportsProvider>
            </NotificationsProvider>
          </EmergencyModeProvider>
        </LanguageProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
