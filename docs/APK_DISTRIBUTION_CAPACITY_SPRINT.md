# Agile APK Distribution Capacity Sprint

## Sprint goal

Make the Android build distributable at the largest practical size GitHub can host, without adding artificial data or committing generated binaries to Git history.

## GitHub constraints and design

- GitHub Releases accepts up to 1,000 assets per release; each individual asset must be smaller than 2 GiB. GitHub documents no aggregate release-asset size or bandwidth limit.
- A normal Git repository blocks individual files larger than 100 MiB. The APK must therefore remain a Release asset, not a tracked source file.
- GitHub Actions artifact storage is a separate quota (500 MB on GitHub Free), so this workflow does not create a second large copy as an Actions artifact.
- This workflow targets a conservative 2,000 MiB maximum for each uploaded release file. The margin avoids operating at the exact 2 GiB boundary.
- If the built APK is at or below 2,000 MiB, the release contains one installable `ClutchCraft-XR.apk`.
- If it is larger, the packaging script streams it into numbered parts, each no larger than 2,000 MiB. The release includes per-part SHA-256 checksums, a full-APK SHA-256 digest, and reassembly instructions.
- The APK is never padded or filled to reach a target size. Its size is determined by real application code and assets.

## User story

As a player, I want the complete Android build to remain downloadable from GitHub even when future game content makes the APK very large.

## Implementation

1. Build the Android debug APK using the existing Capacitor/Gradle workflow.
2. Run `scripts/package-apk-release.mjs prepare` to create either one APK or GitHub-safe split parts.
3. Publish release files to the `latest-apk` prerelease only for builds on `main` or `master`; pull-request builds validate packaging but do not upload binaries or modify the release.
4. Fail the release step on upload errors instead of hiding failures with `continue-on-error`.

## Reassembly

For a split release, download every `ClutchCraft-XR.apk.part-XXX` file and the checksum/instruction files into one folder. Verify the parts:

```bash
sha256sum -c SHA256SUMS.txt
```

From a checkout of this repository using Node.js 22 or newer, reassemble them in numeric order:

```bash
node scripts/package-apk-release.mjs join ClutchCraft-XR.apk ClutchCraft-XR.apk.part-000 ClutchCraft-XR.apk.part-001
```

Include every part present in the release command. Finally, compare the SHA-256 of the reconstructed APK with the full digest in `APK-SHA256.txt` before installing it.

For a non-split release, install `ClutchCraft-XR.apk` directly after checking it against `SHA256SUMS.txt`.

## Acceptance criteria

- No APK or other generated build binary is committed to the regular Git repository.
- Every published Release asset is at most 2,000 MiB.
- A small APK is published as one directly installable APK.
- An oversized APK is split without loading the whole file into memory.
- Split parts can be reassembled byte-for-byte and are covered by SHA-256 verification.
- Pull-request builds can validate the APK packaging step but cannot overwrite the public `latest-apk` Release.
- The pipeline avoids duplicate large-file storage in GitHub Actions artifacts.
- Android build failure or release-upload failure is visible as a failed workflow, not silently ignored.

## Out of scope

This sprint does not inflate the APK with dummy files, alter runtime graphics or physics, or promise a specific final APK size. It also does not make a debug APK suitable for Google Play publication; store distribution should use a properly signed release build or an Android App Bundle.
