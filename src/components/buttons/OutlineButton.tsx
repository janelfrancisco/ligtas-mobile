import React from 'react';
import { ButtonBase, ButtonBaseProps } from './ButtonBase';

export function OutlineButton(props: Omit<ButtonBaseProps, 'variant'>) {
  return <ButtonBase {...props} variant="outline" />;
}
