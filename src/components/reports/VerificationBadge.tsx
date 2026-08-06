import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type VerificationStatus = 'Verified' | 'Pending' | 'Rejected';
type Props = { status: VerificationStatus };
const stylesFor: Record<VerificationStatus, { bg: string; color: string }> = { Verified: { bg: '#EAF9EF', color: colors.success }, Pending: { bg: '#FFF4E5', color: '#D97706' }, Rejected: { bg: '#FDEEEE', color: colors.danger } };
export function VerificationBadge({ status }: Props) { const item = stylesFor[status]; return <View style={[styles.badge, { backgroundColor: item.bg }]}><Text style={[styles.text, { color: item.color }]}>{status}</Text></View>; }
const styles = StyleSheet.create({ badge: { alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 }, text: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 10 } });
