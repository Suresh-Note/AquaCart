const fs = require("node:fs");
const path = require("node:path");
module.exports = ({ config }) => {
  const file =
    process.env.GOOGLE_SERVICES_JSON ||
    path.join(__dirname, "google-services.json");
  if (process.env.GOOGLE_SERVICES_JSON && !fs.existsSync(file))
    throw new Error(
      "GOOGLE_SERVICES_JSON must point to the Android Firebase client configuration.",
    );
  return {
    ...config,
    plugins: [...(config.plugins ?? []), "expo-notifications", "./plugins/withAppUpdates"],
    android: {
      ...config.android,
      ...(fs.existsSync(file) ? { googleServicesFile: file } : {}),
    },
  };
};
