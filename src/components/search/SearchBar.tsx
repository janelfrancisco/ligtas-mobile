import { Ionicons } from '@expo/vector-icons';
import type { TextInputProps } from 'react-native';

import { InputField } from '@/components/inputs/InputField';
import { colors } from '@/theme';

type SearchBarProps = Omit<TextInputProps, 'style'>;

export function SearchBar({ placeholder = 'Search alerts...', ...props }: SearchBarProps) {
  return (
    <InputField
      {...props}
      placeholder={placeholder}
      leftElement={<Ionicons name="search-outline" size={20} color={colors.text.secondary} />}
    />
  );
}
