const { existsSync } = require("node:fs");
const { resolve } = require("node:path");

module.exports = ({ config }) => {
  const versionCode = process.env.ANDROID_VERSION_CODE;
  const linkHost = process.env.SERVICE_LINK_HOST;
  const android = { ...config.android };
  const ios = { ...config.ios };

  const firebasePath = process.env.GOOGLE_SERVICES_JSON ?? android.googleServicesFile;
  const requireFirebase = process.env.SERVICEAPP_REQUIRE_FIREBASE === "1" ||
    (process.env.EAS_BUILD_PLATFORM === "android" && process.env.EAS_BUILD_PROFILE === "production");
  if (firebasePath && existsSync(resolve(__dirname, firebasePath))) {
    android.googleServicesFile = firebasePath;
  } else if (requireFirebase || process.env.GOOGLE_SERVICES_JSON) {
    throw new Error("Android Firebase configuration is missing. Provide a valid google-services.json file.");
  } else {
    delete android.googleServicesFile;
  }

  if (versionCode) {
    const value = Number(versionCode);
    if (!Number.isInteger(value) || value < 1 || value > 2100000000) {
      throw new Error("ANDROID_VERSION_CODE must be a positive Android version code.");
    }
    android.versionCode = value;
  }

  if (linkHost) {
    if (!/^[a-z0-9]+(?:[.-][a-z0-9]+)+$/i.test(linkHost)) {
      throw new Error("SERVICE_LINK_HOST must be a DNS hostname.");
    }
    android.intentFilters = android.intentFilters.map((filter) => ({
      ...filter,
      data: filter.data.map((entry) => entry.scheme === "https" ? { ...entry, host: linkHost } : entry),
    }));
    ios.associatedDomains = [`applinks:${linkHost}`];
  }

  const plugins = config.plugins.map((plugin) => {
    if (linkHost && Array.isArray(plugin) && plugin[0] === "expo-router") {
      return ["expo-router", { ...plugin[1], origin: `https://${linkHost}` }];
    }
    return plugin;
  });
  return { ...config, android, ios, plugins };
};
