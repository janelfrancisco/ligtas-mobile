import { Children, type ReactNode } from 'react';
import { Text as NativeText, type TextProps } from 'react-native';

import { useLanguage } from '@/contexts/LanguageContext';

export type LocalizedTextProps = TextProps & {
  translate?: boolean;
};

function localizeNode(node: ReactNode, translate: (text: string) => string): ReactNode {
  if (typeof node !== 'string') return node;
  const value = node.trim();
  return value ? node.replace(value, translate(value)) : node;
}

export function LocalizedText({ children, translate: shouldTranslate = true, ...props }: LocalizedTextProps) {
  const { t } = useLanguage();
  return (
    <NativeText {...props}>
      {shouldTranslate ? Children.map(children, (child) => localizeNode(child, t)) : children}
    </NativeText>
  );
}
