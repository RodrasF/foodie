/* global __dirname */
const { execSync } = require('node:child_process');
const path = require('node:path');

const SEMVER_TAG_REGEX = /^v(\d+)\.(\d+)\.(\d+)$/;

function parseSemver(raw) {
  const cleaned = String(raw).trim().replace(/^v/, '');
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(cleaned);
  if (!match) {
    throw new Error(`Invalid semantic version: "${raw}"`);
  }
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
  };
}

function formatSemver(v) {
  return `${v.major}.${v.minor}.${v.patch}`;
}

function compareSemver(a, b) {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

function semverToVersionCode(v) {
  return v.major * 10000 + v.minor * 100 + v.patch;
}

/**
 * Determines the next semantic version bump from Conventional Commit messages
 * since the last release tag.
 * - Breaking change (`type!:` or `BREAKING CHANGE`) -> major
 * - `feat:` / `feat(scope):` -> minor
 * - Anything else (`fix:`, `style:`, `chore:`, `ci:`, etc.) -> patch
 */
function detectBumpLevel(commitMessages) {
  let hasMinor = false;

  for (const msg of commitMessages) {
    const trimmed = msg.trim();
    if (!trimmed) {
      continue;
    }
    const firstLine = trimmed.split(/\r?\n/, 1)[0];
    if (
      /^[a-z]+(\([^)]+\))?!:/.test(firstLine) ||
      /^BREAKING[ -]CHANGE:/m.test(trimmed)
    ) {
      return 'major';
    }
    if (/^feat(\([^)]+\))?:/.test(firstLine)) {
      hasMinor = true;
    }
  }

  return hasMinor ? 'minor' : 'patch';
}

function computeNextReleaseVersion({
  baseVersion,
  latestTag,
  commitMessages,
}) {
  const base = parseSemver(baseVersion);

  if (!latestTag) {
    return {
      version: formatSemver(base),
      tag: `v${formatSemver(base)}`,
      versionCode: semverToVersionCode(base),
    };
  }

  const latest = parseSemver(latestTag);
  const bump = detectBumpLevel(commitMessages);

  const incremented =
    bump === 'major'
      ? { major: latest.major + 1, minor: 0, patch: 0 }
      : bump === 'minor'
        ? { major: latest.major, minor: latest.minor + 1, patch: 0 }
        : { major: latest.major, minor: latest.minor, patch: latest.patch + 1 };

  const chosen =
    compareSemver(base, incremented) > 0 ? base : incremented;

  const version = formatSemver(chosen);
  return {
    version,
    tag: `v${version}`,
    versionCode: semverToVersionCode(chosen),
  };
}

function getLatestSemverTag() {
  const raw = execSync('git tag -l "v*.*.*" --sort=-v:refname', {
    encoding: 'utf8',
  });
  const tags = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((tag) => SEMVER_TAG_REGEX.test(tag));
  return tags[0] ?? null;
}

function getCommitMessagesSince(tag) {
  const range = tag ? `${tag}..HEAD` : 'HEAD';
  const raw = execSync(`git log ${range} --format=%B%x1e`, {
    encoding: 'utf8',
  });
  return raw
    .split('\x1e')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

if (require.main === module) {
  const appJsonPath = path.resolve(__dirname, '..', 'app.json');
  const appJson = require(appJsonPath);
  const latestTag = getLatestSemverTag();
  const commitMessages = latestTag ? getCommitMessagesSince(latestTag) : [];

  const result = computeNextReleaseVersion({
    baseVersion: appJson.expo.version,
    latestTag,
    commitMessages,
  });

  process.stdout.write(`${JSON.stringify(result)}\n`);
}

module.exports = {
  parseSemver,
  semverToVersionCode,
  detectBumpLevel,
  computeNextReleaseVersion,
};
