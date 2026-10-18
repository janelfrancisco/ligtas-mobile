const fs = require('node:fs');
const path = require('node:path');
const appRoot = path.dirname(require.resolve('./app.json'));
module.exports = ({ config }) => {
  const androidFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const iosFile = process.env.GOOGLE_SERVICES_PLIST || './GoogleService-Info.plist';
  const androidReady = fs.existsSync(path.resolve(appRoot, androidFile));
  const iosReady = fs.existsSync(path.resolve(appRoot, iosFile));
  return {
    ...config,
    android: { ...config.android, ...(androidReady ? { googleServicesFile: androidFile } : {}) },
    ios: { ...config.ios, ...(iosReady ? { googleServicesFile: iosFile } : {}) },
    plugins: [...(config.plugins || []), ...(androidReady || iosReady ? ['@react-native-firebase/app', '@react-native-firebase/auth'] : [])],
  };
};
