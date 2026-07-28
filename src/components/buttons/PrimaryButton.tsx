import React from 'react';
import { ButtonBase, ButtonBaseProps } from './ButtonBase';

export function PrimaryButton(props: Omit<ButtonBaseProps, 'variant'>) {
  return <ButtonBase {...props} variant="primary" />;
}
