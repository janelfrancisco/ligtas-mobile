import { Image, StyleSheet, View } from 'react-native';

/** Frame the supplied artwork without modifying or redrawing the source image. */
export function BrandLogo({ width = 144, onDark = false, transparentBlue = false }: { width?: number; onDark?: boolean; transparentBlue?: boolean }) {
  const imageSize = width / 0.62;
  const imageSource = transparentBlue ? require('../../../assets/images/ligtas-logo-blue-transparent.png') : onDark ? require('../../../assets/images/ligtas-logo-on-dark.png') : require('../../../assets/images/ligtas-logo-white.jpg');
  return <View accessible accessibilityRole="image" accessibilityLabel="LigTAS logo" style={[styles.frame, { width, height: width * 0.95, backgroundColor: onDark || transparentBlue ? 'transparent' : '#FFFFFF' }]}>
    <Image source={imageSource} accessible={false} resizeMode="contain" style={{ position: 'absolute', width: imageSize, height: imageSize, left: -imageSize * 0.19, top: -imageSize * 0.11 }} />
  </View>;
}
const styles = StyleSheet.create({ frame: { overflow: 'hidden', backgroundColor: '#FFFFFF', borderRadius: 6, flexShrink: 0 } });
