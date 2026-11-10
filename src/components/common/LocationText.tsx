import { StyleSheet, Text, type TextProps } from 'react-native';
import { fontFamily } from '@/theme';

const locationMetadata = /([\(\[]?\s*[+-]?\d{1,2}\.\d+\s*,\s*[+-]?\d{1,3}\.\d+\s*[\)\]]?|(?:pinned|pin)\s+location)/i;
/** Keep the complete location, using secondary typography for map metadata. */
export function LocationText({ value, ...props }: Omit<TextProps, 'children'> & { value: string }) {
  return <Text {...props}>{String(value ?? '').split(locationMetadata).map((part, index) =>
    <Text key={index} style={locationMetadata.test(part) ? styles.metadata : undefined}>{part}</Text>
  )}</Text>;
}
const styles = StyleSheet.create({ metadata: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, fontWeight: '400' } });
