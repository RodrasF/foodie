# Contributing to Foodie

Thank you for contributing to Foodie. Please follow the guidelines below to keep history clean, reviews straightforward, and documentation accurate.

## Branching Workflow

- Always create a new branch from `main` for every change. Do not commit directly to `main`.
- Use descriptive branch names with the appropriate prefix:
  - `feature/<short-description>` for new features or enhancements (for example, `feature/review-photo-picker`)
  - `bugfix/<short-description>` for bug fixes (for example, `bugfix/fts-search-escaping`)
  - `docs/<short-description>` for documentation-only updates
  - `chore/<short-description>` for maintenance, tooling, or dependency updates
- Open a Pull Request (PR) targeting `main` for every change.

## Commit Convention

This repository follows [Conventional Commits](https://www.conventionalcommits.org/). Format commit messages as:

```text
<type>(<optional-scope>): <short imperative summary>
```

Common types:
- `feat`: A new user-facing feature
- `fix`: A bug fix
- `docs`: Documentation changes only
- `test`: Adding or updating tests
- `refactor`: Code changes that neither fix a bug nor add a feature
- `style`: Formatting or style adjustments without logic changes
- `chore`: Build scripts, tooling, CI, or dependency updates

Examples:
- `feat(journal): add hierarchical category filter to sort sheet`
- `fix(backup): clean up temporary files when zip import fails`
- `docs(adr): add v1 architecture and data model record`
- `test(db): cover subcategory field inheritance queries`

## Pull Request Checks

Before a Pull Request can be merged into `main`:
1. All automated PR checks must pass, including the full application test suite, TypeScript type checking, and linting.
2. New features and bug fixes must include corresponding automated tests.
3. Keep PRs focused and reasonably scoped so they are easy to review.

## Documentation

Every change that affects architecture, data schema, setup, workflows, or user-facing behavior must update the relevant documentation in the same Pull Request:
- Update `README.md` when setup steps, scripts, or project capabilities change.
- Add or update Architecture Decision Records under `docs/adr/` when making structural or technical decisions.
- Update design references under `docs/mockups/` when significant UI flows change.
