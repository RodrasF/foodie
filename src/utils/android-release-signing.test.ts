import { applyReleaseSigningToGradle } from '../../plugins/with-android-release-signing';

const SAMPLE_BUILD_GRADLE = `
android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.debug
            minifyEnabled false
        }
    }
}
`;

describe('with-android-release-signing config plugin', () => {
  it('injects env-backed release signingConfig and updates release buildType idempotently', () => {
    const once = applyReleaseSigningToGradle(SAMPLE_BUILD_GRADLE);
    expect(once).toContain('ANDROID_KEYSTORE_FILE');
    expect(once).toContain('signingConfigs.release');
    expect(once).toContain(
      'signingConfig System.getenv("ANDROID_KEYSTORE_FILE") ? signingConfigs.release : signingConfigs.debug',
    );
    // Debug buildType remains unchanged
    expect(once).toMatch(/debug\s*\{\s*signingConfig signingConfigs\.debug/);

    // Running twice produces identical output
    const twice = applyReleaseSigningToGradle(once);
    expect(twice).toBe(once);
  });

  it('throws a clear error if signingConfigs block is missing', () => {
    expect(() => applyReleaseSigningToGradle('android {}')).toThrow(
      /could not locate signingConfigs/i,
    );
  });
});
