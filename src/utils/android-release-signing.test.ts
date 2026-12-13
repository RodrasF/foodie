import { applyReleaseSigningToGradle } from '../../plugins/with-android-release-signing';
import {
  checkProjectAutolinkingExclusions,
  findExcludedModuleViolations,
} from '../../scripts/check-android-autolinking';
import {
  computeNextReleaseVersion,
  semverToVersionCode,
} from '../../scripts/next-release-version';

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

describe('next-release-version semver calculator', () => {
  it('uses app.json base version for the initial release when no semver tag exists', () => {
    expect(
      computeNextReleaseVersion({
        baseVersion: '1.0.0',
        latestTag: null,
        commitMessages: ['feat(ui): initial release'],
      }),
    ).toEqual({
      version: '1.0.0',
      tag: 'v1.0.0',
      versionCode: 10000,
    });
  });

  it('bumps patch, minor, and major based on Conventional Commits since last tag', () => {
    expect(
      computeNextReleaseVersion({
        baseVersion: '1.0.0',
        latestTag: 'v1.0.0',
        commitMessages: ['fix(theme): adjust dark mode divider contrast'],
      }),
    ).toEqual({
      version: '1.0.1',
      tag: 'v1.0.1',
      versionCode: 10001,
    });

    expect(
      computeNextReleaseVersion({
        baseVersion: '1.0.0',
        latestTag: 'v1.0.3',
        commitMessages: [
          'fix(db): handle empty search',
          'feat(backup): add zip photo export',
        ],
      }),
    ).toEqual({
      version: '1.1.0',
      tag: 'v1.1.0',
      versionCode: 10100,
    });

    expect(
      computeNextReleaseVersion({
        baseVersion: '1.0.0',
        latestTag: 'v1.4.2',
        commitMessages: ['feat(db)!: migrate schema to v2'],
      }),
    ).toEqual({
      version: '2.0.0',
      tag: 'v2.0.0',
      versionCode: 20000,
    });

    expect(
      computeNextReleaseVersion({
        baseVersion: '1.0.0',
        latestTag: 'v1.4.2',
        commitMessages: ['refactor(api): rename fields\n\nBREAKING CHANGE: new backup format'],
      }),
    ).toEqual({
      version: '2.0.0',
      tag: 'v2.0.0',
      versionCode: 20000,
    });
  });

  it('honors a higher manual version bump in app.json and generates monotonic versionCode', () => {
    expect(
      computeNextReleaseVersion({
        baseVersion: '2.0.0',
        latestTag: 'v1.2.0',
        commitMessages: ['chore: bump version'],
      }),
    ).toEqual({
      version: '2.0.0',
      tag: 'v2.0.0',
      versionCode: 20000,
    });

    expect(semverToVersionCode({ major: 1, minor: 2, patch: 3 })).toBe(10203);
  });
});

describe('Android autolinking exclusion guard', () => {
  it('detects direct and wrapper imports of excluded native modules', () => {
    const excluded = [
      'react-native-reanimated',
      'react-native-worklets',
      'react-native-gesture-handler',
    ];

    expect(
      findExcludedModuleViolations(
        `import Animated from 'react-native-reanimated';`,
        excluded,
      ),
    ).toHaveLength(1);

    expect(
      findExcludedModuleViolations(
        `import { Drawer } from 'expo-router/drawer';`,
        excluded,
      ),
    ).toHaveLength(1);

    expect(
      findExcludedModuleViolations(
        `import { Stack } from 'expo-router/stack';`,
        excluded,
      ),
    ).toEqual([]);
  });

  it('ensures no source file in src/ imports a package excluded from Android autolinking', () => {
    expect(checkProjectAutolinkingExclusions()).toEqual([]);
  });
});
