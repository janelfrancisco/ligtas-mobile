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
import { OfficialAlertsProvider } from '@/contexts/OfficialAlertsContext';
import { OutboxSync } from '@/components/common/SyncStatus';
import { PushNotificationRouting } from '@/components/common/PushNotificationRouting';
import { AuthProvider } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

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
                      <Stack screenOptions={{ headerShown: false }} />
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
