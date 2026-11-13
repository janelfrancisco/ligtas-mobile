const { expo } = require('./app.json');
const fs = require('node:fs');
const path = require('node:path');
const { validateGoogleServicesConfig } = require('./scripts/validateGoogleServicesConfig.cjs');

module.exports = ({ config = {} }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const projectRoot = path.dirname(require.resolve('./app.json'));
  const absoluteGoogleServicesFile = path.isAbsolute(googleServicesFile)
    ? googleServicesFile
    : path.resolve(projectRoot, googleServicesFile);
  const shouldRequireGoogleServices = process.env.EAS_BUILD === 'true'
    && process.env.EAS_BUILD_PLATFORM === 'android';

  if (shouldRequireGoogleServices || fs.existsSync(absoluteGoogleServicesFile)) {
    validateGoogleServicesConfig(absoluteGoogleServicesFile, {
      expectedProjectId: 'ligtas-d7a4c',
      expectedPackage: config.android?.package || expo.android.package,
    });
  }

  return {
    ...expo,
    ...config,
    android: {
      ...expo.android,
      ...config.android,
      ...(fs.existsSync(absoluteGoogleServicesFile) ? { googleServicesFile } : {}),
    },
  };
};
