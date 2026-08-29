import { colors } from '@/theme';

export type RoadStatus = 'PASSABLE' | 'LIMITED' | 'NOT PASSABLE';

export const roadStatusColors: Record<RoadStatus, string> = {
  PASSABLE: colors.success,
  LIMITED: colors.warning,
  'NOT PASSABLE': colors.danger,
};

export const evacuationCenterColor = colors.primary;
