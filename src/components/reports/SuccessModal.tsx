import { Ionicons } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

type Props = { visible: boolean; onDone: () => void };
export function SuccessModal({ visible, onDone }: Props) { return <Modal visible={visible} transparent animationType="fade" onRequestClose={onDone}><View style={styles.overlay}><View style={styles.modal}><View style={styles.icon}><Ionicons name="checkmark" size={34} color={colors.text.inverse} /></View><Text style={styles.title}>Report Saved</Text><Text style={styles.message}>Saved on this device. Your report uploads for verification when a connection is available.</Text><PrimaryButton title="Done" onPress={onDone} style={styles.button} /></View></View></Modal>; }
const styles = StyleSheet.create({ overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, modal: { width: '100%', maxWidth: 340, backgroundColor: colors.background.elevated, borderRadius: radius.lg, alignItems: 'center', padding: spacing.xl, ...shadows.lg }, icon: { width: 64, height: 64, borderRadius: radius.full, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }, title: { ...typography.styles.title, fontFamily: fontFamily.bold, color: colors.text.primary }, message: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm }, button: { alignSelf: 'stretch', marginTop: spacing.lg } });
