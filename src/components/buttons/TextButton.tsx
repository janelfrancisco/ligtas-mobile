import React from 'react';
import { ButtonBase, ButtonBaseProps } from './ButtonBase';

export function TextButton(props: Omit<ButtonBaseProps, 'variant'>) {
  return <ButtonBase {...props} variant="text" />;
}
