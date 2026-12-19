const { withAndroidManifest, withDangerousMod, withMainApplication } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

function upsert(parent, type, name, attrs = {}, children = {}) {
  const list = (parent[type] ??= []);
  const entry = list.find(item => item.$["android:name"] === name);
  const node = { $: { "android:name": name, ...attrs }, ...children };
  if (entry) Object.assign(entry, node);
  else list.push(node);
}

module.exports = function withAppUpdates(config) {
  config = withAndroidManifest(config, mod => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application[0];
    for (const permission of ["REQUEST_INSTALL_PACKAGES", "RECEIVE_BOOT_COMPLETED", "POST_NOTIFICATIONS"]) {
      upsert(manifest, "uses-permission", "android.permission." + permission);
    }
    upsert(app, "activity", ".UpdateActivity", {
      "android:exported": "false",
      "android:theme": "@android:style/Theme.Material.Light.Dialog.Alert",
      "android:launchMode": "singleTop",
    });
    upsert(app, "service", ".UpdateJob", {
      "android:exported": "true",
      "android:permission": "android.permission.BIND_JOB_SERVICE",
    });
    upsert(app, "provider", ".UpdateProvider", {
      "android:authorities": "in.aquacart.shopping.updates",
      "android:exported": "false",
      "android:grantUriPermissions": "true",
    }, { "meta-data": [{ $: {
      "android:name": "android.support.FILE_PROVIDER_PATHS",
      "android:resource": "@xml/aquacart_updates",
    } }] });
    return mod;
  });
  config = withMainApplication(config, mod => {
    const marker = "PackageList(this).packages.apply {";
    const app = mod.modResults;
    if (!app.contents.includes(marker)) throw new Error("Missing Kotlin package list");
    if (!app.contents.includes("add(UpdatePackage())")) {
      app.contents = app.contents.replace(marker, marker + "\n              add(UpdatePackage())");
    }
    return mod;
  });
  return withDangerousMod(config, ["android", async mod => {
    const main = path.join(mod.modRequest.platformProjectRoot, "app/src/main");
    const src = path.join(main, "java/in/aquacart/shopping");
    const xml = path.join(main, "res/xml");
    fs.mkdirSync(src, {recursive:true});
    fs.mkdirSync(xml, {recursive:true});
    for (const file of ["Releases.kt", "UpdateChecks.kt", "UpdateActivity.kt"]) {
      fs.copyFileSync(path.join(__dirname, "updates", file), path.join(src, file));
    }
    fs.writeFileSync(path.join(xml, "aquacart_updates.xml"),
      '<paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="updates" path="app-updates/"/></paths>');
    return mod;
  }]);
};
