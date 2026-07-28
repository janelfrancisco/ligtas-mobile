import React from 'react';
import { TextInputProps } from 'react-native';
import { InputField } from './InputField';
import { Ionicons } from '@expo/vector-icons';

export function SearchInput(props: TextInputProps & { label?: string; helperText?: string; errorMessage?: string; required?: boolean; backgroundVariant?: 'light' | 'dark'; }) {
  return (
    <InputField
      placeholder="Search"
      leftElement={<Ionicons name="search" size={20} color="#6B7280" />}
      {...props}
    />
  );
}
