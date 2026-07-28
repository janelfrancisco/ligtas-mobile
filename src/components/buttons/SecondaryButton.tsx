import React from 'react';
import { ButtonBase, ButtonBaseProps } from './ButtonBase';

export function SecondaryButton(props: Omit<ButtonBaseProps, 'variant'>) {
  return <ButtonBase {...props} variant="secondary" />;
}
