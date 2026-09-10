import { forwardRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { useLanguage } from '@/contexts/LanguageContext';

export const LocalizedTextInput = forwardRef<TextInput, TextInputProps>(function LocalizedTextInput(
  { placeholder, accessibilityLabel, ...props },
  ref,
) {
  const { t } = useLanguage();
  return <TextInput ref={ref} placeholder={placeholder ? t(placeholder) : placeholder} accessibilityLabel={accessibilityLabel ? t(accessibilityLabel) : accessibilityLabel} {...props} />;
});
