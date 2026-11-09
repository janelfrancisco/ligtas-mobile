const { expo } = require('./app.json');

module.exports = ({ config }) => ({
  ...expo,
  ...config,
  android: {
    ...expo.android,
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json',
  },
});
