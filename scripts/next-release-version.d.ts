export interface SemverParts {
  major: number;
  minor: number;
  patch: number;
}

export interface NextReleaseVersion {
  version: string;
  tag: string;
  versionCode: number;
}

export declare function parseSemver(raw: string): SemverParts;
export declare function semverToVersionCode(v: SemverParts): number;
export declare function detectBumpLevel(
  commitMessages: string[],
): 'major' | 'minor' | 'patch';
export declare function computeNextReleaseVersion(input: {
  baseVersion: string;
  latestTag: string | null;
  commitMessages: string[];
}): NextReleaseVersion;
