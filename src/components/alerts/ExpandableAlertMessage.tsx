import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily } from '@/theme';

export function ExpandableAlertMessage({ message, style }: { message: string; style?: StyleProp<TextStyle> }) {
  const [selection, setSelection] = useState<{ message: string; expanded: boolean } | null>(null);
  const expanded = selection?.message === message && selection.expanded;
  const collapsible = message.length > 120 || message.split(/\r?\n/).length > 2;
  return <View>
    <Text style={[style, collapsible && !expanded && styles.preview]} numberOfLines={collapsible && !expanded ? 2 : undefined}>{message}</Text>
    {collapsible ? <Pressable accessibilityRole="button" hitSlop={6} accessibilityState={{ expanded: Boolean(expanded) }} onPress={event => {
      event.stopPropagation();
      setSelection({ message, expanded: !expanded });
    }} style={styles.toggle}>
      <Text style={styles.label}>{expanded ? 'Show less' : 'Read more'}</Text>
    </Pressable> : null}
  </View>;
}
const styles = StyleSheet.create({
  preview: { marginBottom: 0 },
  toggle: { alignSelf: 'flex-start', minHeight: 32, paddingVertical: 6, paddingRight: 12, justifyContent: 'center' },
  label: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.primary },
});
