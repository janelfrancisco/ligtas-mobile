import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { LANGUAGE_STORAGE_KEY, translateText, type AppLanguage } from '@/i18n/translations';

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => Promise<void>;
  t: (text: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const key = user?.id ? `${LANGUAGE_STORAGE_KEY}:${user.id}` : LANGUAGE_STORAGE_KEY;
  const [preference, setPreference] = useState<{ key: string; language: AppLanguage } | null>(null);
  const language = preference?.key === key ? preference.language : 'English';
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(key).then(saved => {
      if (active && (saved === 'English' || saved === 'Filipino')) {
        setPreference(current => current?.key === key ? current : { key, language: saved });
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [key]);

  const setLanguage = useCallback(async (nextLanguage: AppLanguage) => {
    setPreference({ key, language: nextLanguage });
    await AsyncStorage.setItem(key, nextLanguage);
  }, [key]);

  const t = useCallback((text: string) => translateText(text, language), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}
