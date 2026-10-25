import { colors } from '@/theme';

export type RoadStatus = 'PASSABLE' | 'LIMITED' | 'NOT PASSABLE' | 'FLOODED';

export const roadStatusColors: Record<RoadStatus, string> = {
  FLOODED: '#0284c7',
  PASSABLE: colors.success,
  LIMITED: colors.warning,
  'NOT PASSABLE': colors.danger,
};

export const evacuationCenterColor = colors.primary;
