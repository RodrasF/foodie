const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING_MARKER = '// foodie-release-signing';

const RELEASE_SIGNING_BLOCK = `        ${RELEASE_SIGNING_MARKER}
        release {
            if (System.getenv("ANDROID_KEYSTORE_FILE")) {
                storeFile file(System.getenv("ANDROID_KEYSTORE_FILE"))
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }`;

/**
 * Patches Expo's generated android/app/build.gradle so `assembleRelease` signs
 * with the release keystore whenever ANDROID_KEYSTORE_FILE is set in env,
 * falling back cleanly to signingConfigs.debug for local unsigned builds.
 */
function applyReleaseSigningToGradle(contents) {
  let updated = contents;

  if (!updated.includes(RELEASE_SIGNING_MARKER)) {
    const signingConfigsRegex = /(signingConfigs\s*\{)/;
    if (!signingConfigsRegex.test(updated)) {
      throw new Error(
        'with-android-release-signing: could not locate signingConfigs block in android/app/build.gradle',
      );
    }
    updated = updated.replace(
      signingConfigsRegex,
      `$1\n${RELEASE_SIGNING_BLOCK}`,
    );
  }

  const releaseSigningLine =
    'signingConfig System.getenv("ANDROID_KEYSTORE_FILE") ? signingConfigs.release : signingConfigs.debug';

  if (!updated.includes(releaseSigningLine)) {
    const releaseBlockRegex =
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
    if (!releaseBlockRegex.test(updated)) {
      throw new Error(
        'with-android-release-signing: could not locate release buildType signingConfig in android/app/build.gradle',
      );
    }
    updated = updated.replace(
      releaseBlockRegex,
      `$1${releaseSigningLine}`,
    );
  }

  return updated;
}

function withAndroidReleaseSigning(config) {
  const rawVersionName = process.env.ANDROID_VERSION_NAME;
  if (rawVersionName && rawVersionName.trim()) {
    config.version = rawVersionName.trim();
  }

  const rawVersionCode = process.env.ANDROID_VERSION_CODE;
  if (rawVersionCode) {
    const parsed = Number.parseInt(rawVersionCode, 10);
    if (Number.isInteger(parsed) && parsed > 0) {
      config.android = {
        ...config.android,
        versionCode: parsed,
      };
    }
  }

  return withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== 'groovy') {
      throw new Error(
        `with-android-release-signing: expected Groovy build.gradle, got ${modConfig.modResults.language}`,
      );
    }
    modConfig.modResults.contents = applyReleaseSigningToGradle(
      modConfig.modResults.contents,
    );
    return modConfig;
  });
}

withAndroidReleaseSigning.applyReleaseSigningToGradle =
  applyReleaseSigningToGradle;

module.exports = withAndroidReleaseSigning;
