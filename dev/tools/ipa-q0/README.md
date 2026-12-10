# Dune iOS packaging: Q0 isolated qualification

Research-only; do not merge or publish. This app contains no game data, no player saves, no network endpoint and no signing credentials. It verifies the real default Capacitor 8.6.2 WKWebView local origin before game integration. The Swift subclass only captures a synthetic test report; it never implements or substitutes Web Locks.

On a fresh macOS/Xcode 27 checkout with Node 22+:
```sh
cd dev/tools/ipa-q0
npm install --ignore-scripts --no-audit --no-fund
npm run prepare:ios
npm run qualify
```

The simulator must provide an actual iPhone device profile. Each of the secure context, SHA-256, localStorage, bundled fetch, native same-origin exclusive lock contention and release, WASM, blob Worker and WebGL2 readback is checked twice. The second launch is a new process and must retain the synthetic storage value. A failure is a HOLD, not permission to bypass the save gate. No simulator pass proves physical iPhone performance or the game's full asset pipeline. The npm lock is experimental and generated locally; reproducible integration requires a reviewed committed lockfile in the later package. The isolated CI does not replace any mandatory PWA PR or publication checks.

The pinned Capacitor SceneDelegate is patched to instantiate a single research controller programmatically; redundant storyboard entry declarations are removed. A separate native/JavaScript stage file is diagnostic only and never satisfies the final report gate. The compiled bundle's scene configuration and probe files are checked before launch.
