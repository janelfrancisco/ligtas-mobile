export const fontFamily = {
  light: 'Lexend-Light',
  regular: 'Lexend-Regular',
  medium: 'Lexend-Medium',
  semibold: 'Lexend-SemiBold',
  bold: 'Lexend-Bold',
  extraBold: 'Lexend-ExtraBold',
} as const;

export const typography = {
  fontSizes: {
    display: 48,
    heading: 32,
    title: 24,
    body: 16,
    caption: 12,
    button: 14,
  },

  lineHeights: {
    display: 56,
    heading: 40,
    title: 32,
    body: 24,
    caption: 16,
    button: 20,
  },

  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extraBold: '800' as const,
  },

  styles: {
    screenTitle: {
      fontSize: 20,
      lineHeight: 28,
      fontWeight: '600' as const,
      fontFamily: fontFamily.bold,
    },
    display: {
      fontSize: 48,
      lineHeight: 56,
      fontWeight: '800' as const,
      fontFamily: fontFamily.extraBold, 
    },
    heading: {
      fontSize: 32,
      lineHeight: 40,
      fontWeight: '600' as const,
      fontFamily: fontFamily.semibold,
    },
    title: {
      fontSize: 24,
      lineHeight: 32,
      fontWeight: '600' as const,
      fontFamily: fontFamily.semibold,
    },
    body: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400' as const,
      fontFamily: fontFamily.regular,
    },
    caption: {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '400' as const,
      fontFamily: fontFamily.regular,
    },
    button: {
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '600' as const,
      fontFamily: fontFamily.semibold,
    },
  },
} as const;
