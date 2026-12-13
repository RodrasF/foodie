/* global __dirname */
const fs = require('node:fs');
const path = require('node:path');

// Wrapper packages that depend on excluded animation/gesture native modules at runtime
const WRAPPER_DEPENDENCIES = {
  'expo-router/drawer': [
    'react-native-reanimated',
    'react-native-gesture-handler',
  ],
  'react-native-drawer-layout': [
    'react-native-reanimated',
    'react-native-gesture-handler',
  ],
};

function findExcludedModuleViolations(sourceText, excludedPackages) {
  const excludedSet = new Set(excludedPackages);
  const violations = [];
  const importRegex =
    /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)/g;

  for (const match of sourceText.matchAll(importRegex)) {
    const specifier = match[1] ?? match[2];
    if (!specifier) {
      continue;
    }

    for (const excluded of excludedSet) {
      if (specifier === excluded || specifier.startsWith(`${excluded}/`)) {
        violations.push(
          `imports "${specifier}" while "${excluded}" is excluded in package.json (expo.autolinking.android.exclude). Remove "${excluded}" from the exclude list before using it.`,
        );
      }
    }

    for (const [wrapper, requiredNative] of Object.entries(
      WRAPPER_DEPENDENCIES,
    )) {
      if (specifier === wrapper || specifier.startsWith(`${wrapper}/`)) {
        const missing = requiredNative.filter((pkg) => excludedSet.has(pkg));
        if (missing.length > 0) {
          violations.push(
            `imports "${specifier}" which requires excluded native module(s): ${missing.join(', ')}. Remove them from package.json (expo.autolinking.android.exclude) before using it.`,
          );
        }
      }
    }
  }

  return violations;
}

function collectSourceFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (
      /\.(ts|tsx|js|jsx)$/.test(entry.name) &&
      !/\.test\.(ts|tsx|js|jsx)$/.test(entry.name)
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

function checkProjectAutolinkingExclusions(
  repoRoot = path.resolve(__dirname, '..'),
) {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'),
  );
  const excluded = pkg?.expo?.autolinking?.android?.exclude ?? [];
  const srcDir = path.join(repoRoot, 'src');
  const allViolations = [];

  for (const filePath of collectSourceFiles(srcDir)) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(repoRoot, filePath);
    for (const issue of findExcludedModuleViolations(content, excluded)) {
      allViolations.push(`${rel}: ${issue}`);
    }
  }

  return allViolations;
}

if (require.main === module) {
  const violations = checkProjectAutolinkingExclusions();
  if (violations.length > 0) {
    for (const line of violations) {
      process.stderr.write(`ERROR: ${line}\n`);
    }
    process.exit(1);
  }
}

module.exports = {
  findExcludedModuleViolations,
  checkProjectAutolinkingExclusions,
};
