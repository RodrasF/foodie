export declare function findExcludedModuleViolations(
  sourceText: string,
  excludedPackages: string[],
): string[];

export declare function checkProjectAutolinkingExclusions(
  repoRoot?: string,
): string[];
