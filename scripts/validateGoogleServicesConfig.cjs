const fs = require('node:fs');

function validateGoogleServicesConfig(filePath, { expectedProjectId, expectedPackage }) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error('Android Firebase configuration file is missing. Set GOOGLE_SERVICES_JSON to the approved Firebase config file.');
  }

  let config;
  try {
    config = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    throw new Error('Android Firebase configuration file is not valid JSON.');
  }

  const projectId = config?.project_info?.project_id;
  const projectNumber = String(config?.project_info?.project_number || '');
  const clients = Array.isArray(config?.client) ? config.client.filter((item) => item?.client_info?.android_client_info?.package_name === expectedPackage) : [];
  const client = clients[0];
  const appId = client?.client_info?.mobilesdk_app_id;
  const apiKey = client?.api_key?.find((key) => typeof key?.current_key === 'string' && /^AIza[\w-]{35}$/.test(key.current_key));

  if (projectId !== expectedProjectId || !/^\d+$/.test(projectNumber) || clients.length !== 1
    || typeof appId !== 'string' || !appId.startsWith(`1:${projectNumber}:android:`) || !appId.split(':')[3] || !apiKey) {
    throw new Error('Android Firebase configuration does not match the LigTAS Firebase project and application ID.');
  }

  return true;
}

module.exports = { validateGoogleServicesConfig };
