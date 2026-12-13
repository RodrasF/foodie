# Security Policy

## Supported Versions

Foodie is developed and released continuously from the `main` branch. Security fixes are applied to the latest `v1.x` release.

| Version | Supported |
| ------- | --------- |
| Latest `v1.x` | Yes |
| Older releases | No |

## Data Privacy & Security Model

- **Local-first storage:** All reviews, places, categories, notes, and photos are stored locally on the user's Android device (SQLite + local app storage). Foodie does not operate a backend server or transmit user data to third parties.
- **Optional permissions:** Camera, photo library, and GPS location permissions are requested only when the user explicitly attaches photos or tags a place's coordinates.
- **Backup archives:** Exported `.zip` backups are strictly validated on import (schema checks and zip-slip path traversal prevention) before modifying local SQLite data.
- **Signed releases:** Every official Android APK release is signed with the project's release keystore and includes a GitHub SLSA build provenance attestation (`*.sigstore.json`), verifiable with `gh attestation verify`.

## Reporting a Vulnerability

If you discover a security vulnerability in Foodie, please report it privately rather than opening a public issue:

1. Use GitHub's private vulnerability reporting feature under the repository's **Security -> Advisories -> Report a vulnerability** page: https://github.com/RodrasF/foodie/security/advisories/new
2. Include a clear description of the issue, reproduction steps, and potential impact.

You can expect an initial acknowledgment within 7 days.
