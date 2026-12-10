# Dune GoH — isolated native iOS packaging candidate

This is not a release. The canonical game is built from the same commit, with no change to progression, economy, source, or Babylon. Local assets are verified against the canonical PWA manifests. The native copy omits the service worker and uses the existing writer gate. The stable player origin is capacitor://localhost; the PWA is a separate origin, so progress must be transferred through the existing verified export/import UI.

Mac prerequisites: Xcode 27, Node 22 or newer and Git. From a fresh checkout:
```sh
cd dev
npm ci
cd tools/ipa
npm install --ignore-scripts --no-audit --no-fund
npm run prepare:ios -- --player
open ios/App/App.xcodeproj
```
The separate `--qualification` mode uses a different bundle identifier and synthetic test-only code. Never sign/install it as the player's game. `npm run qualify` requires the qualification project and an iPhone simulator. Do not copy real saves into GitHub. No credentials in this repository. For Q1, the native npm lock is generated and recorded; it must be committed and used with npm ci for final reproducibility. Physical device signing/installation, actual file picker/share behavior, rendering/performance and updates remain later gates. Do not delete the installed PWA or overwrite real progress until verified migration.

The simulator test verifies native WebGL2 rendering, loaded authored model data, an actual successful KTX2 texture decode, verified Base64 export and preview, and synthetic JSON-file import through the existing guarded parser/confirmation. It does not simulate or claim acceptance of the system Files picker or native file sharing.
