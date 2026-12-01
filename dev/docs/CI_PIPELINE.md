# CI/CD после v75 — выпуск без повторной сборки

## Контракт качества

- В `validate-pwa.yml` job `build` один раз собирает `dev/dist`, запускает `check-deps`, `check-bundle`, табличный тест E3 и создаёт `ci-manifest.json` с SHA-256 **каждого** файла результата.
- Jobs `golden`, `ui`, `three-d` скачивают **только этот** артефакт и проверяют манифест до тестов. Golden: обе сборки, 200 боёв, meta, saves, screens. UI: E3 на 844×390 и 667×375, замеры DOM. 3D: телефон, два цикла, одна WebGL-сессия, отсутствие роста ресурсов/ошибок.
- Job `gate` строго требует успеха всех jobs. В нём выполняется «сухая» выкладка (stage) с проверкой SHA-256 скопированных файлов. При FAIL или skipped хотя бы одного обязательного job статус FAIL; публикация запрещена.
- Эталоны переписываются **только отдельно по согласованию**. `--update` отсутствует в обычном workflow.

## Публикация

`publish-pwa.yml` запускается **только** после успешного push-validation `main` с commit message, начинающимся `release:`. Ручной запуск в обход проверок убран. Версия в `dev/version.json` определяется релизом, сами CI-правки не меняют её.

1. Checkout `main`; проверить, что HEAD равен SHA проверенного коммита.
2. По ID успешного validation-run скачать `dune-validated-build` из GitHub Actions.
3. Проверить полные SHA-256, версию в footer и версию service worker; скопировать в корень **точно проверенные** `index.html`, `app.js`, `app.css`, `sw.js`, `babylon3d.js`, `assets/`.
4. Сделать `deploy:` commit через `GITHUB_TOKEN`; отправить **один** запрос GitHub Pages rebuild. Сборка игры повторно не выполняется.
5. Сохранить метаданные в GitHub Actions job summary. Проверить итог Pages deployment; если нет успеха, релиз не считать опубликованным.

Старую открытую PR-ветку нельзя сливать, если её status checks не зелёные. GitHub Pages может сам создать отдельный сборочный run при обновлении `main`; запрос после `GITHUB_TOKEN` нужен для гарантии обновления, так как push бота сам по себе не запускает Pages. Оптимизация гарантирует один **явный** запрос, а не отсутствие любого лишнего автоматического run платформы.

## Как проверять скорость

Использовать timestamps в Actions jobs, отдельно фиксировать: push `release:` → validation success → deployment commit → Pages deploy success. Сравнить с выпуском v75. Очередь GitHub и работа Pages вне нашего контроля; целевые 5–8 минут — оценка, не SLA. Если после изменений `gate` FAIL, не обходить его ручным запуском публикации — сначала исправить проблему.

## Имена и назначения

- `dev/tools/ci-artifact.mjs make`: создаёт проверяемый манифест.
- `dev/tools/ci-artifact.mjs verify`: сверяет полный набор файлов и SHA-256.
- `dev/tools/ci-artifact.mjs stage`: сверяет артефакт и копирует тестированный билд без изменения исходников.

## CI-OPT Impact R1 — candidate
The actual workflow is `validate-pwa.yml`, with one verified artifact and branch-backed Pages. Focused compiled checks execute after download/verification in the existing golden job, in parallel with UI and PWA; no test assertion or required gate is removed. Native focused writer tests have a single owner (`ui`), with legacy economy owner in `pwa`; strict dependencies have the independent `arch-strict` owner. Explicitly registered changed smoke tests select their actual job even under focused normalization. Full regression remains manual and owner-approved only. This is a bounded first optimization, not qualification of all semantic routes. Performance targets require real ordinary PR evidence.

Impact R2: positive test-only route requires every nonmetadata path to be a registered test; mixed source/test keeps conservative scope. Direct owners select specific camera/hero/arena/legend cases rather than unrelated 3D suites; PWA stall tests run if directly edited. Receipt lookup binds coverage to normalized exact diff scope (docs/version excluded, behavior key still mandatory). Scoped post-build acceptance keeps prior 65-minute upper bound; full golden remains 18 minutes. No test cases deleted.

## CI-OPT-C/D — ART scenarios
The previous 1,037-line SHOP-ART integration is split into seven independently executable cases (shared, roster, shop, archive, expedition, combat, utility). Its existing native-pointer, transaction, geometry and screenshot assertions remain; each case uses the same late-save fixture, separate Chromium browser context and both 844×390 / 667×375 viewports for PWA and standalone. Explicit registry in `tools/ci-art-scenarios.mjs` selects actual domain consumers, unions mixed diffs, and preserves all scenarios for shared event/router/art/runner changes. Changing the runner/registry qualifies only this affected suite, not a full game regression. New scenario scripts require explicit registration; invalid/empty/duplicate selectors fail. Legacy unrelated group selection and shared paths remain conservative pending semantic qualification.

## CI-OPT-C semantic pilot
Only the direct `d.node !== undefined` campaign entry branch is admitted to semantic ART routing. Both versions must match the reviewed side-effect-limited AST grammar, and every byte outside the branch must be identical. The plan selects expedition/combat instead of all seven ART scenarios for this specific seam; other focused tests are unchanged and mixed diffs union their owners. Unknown guards, imports, additional changes, dynamic operations, unsupported syntax and router/workflow edits use the previous conservative route. Golden re-proves against actual git base/head before running; receipt scope binds the proof ID. The #369 historical branch is a positive fixture; broad FIND diffs remain conservative. No change to product runtime or full-regression authorization.

## CI-OPT-D — independent ART case receipts
The focused runner executes one scenario/format at a time (both required viewports) and atomically records successful case/format pairs after native process exit and both exact PASS markers. A failed PR run uploads completed entries as a digest-verified immutable artifact. A later run of the same repository/PR/branch/base may inherit only fresh entries from completed failed runs, after validating identity, prior merge parents, and recomputing the case key against both trees. The key binds every tracked file except the six other registered isolated scenario modules, all compiled manifest hashes, exact format, both viewports, Node/Chromium, runner image, locale/timezone and UTC hour. Only the selected module is imported; positive static isolation check is required for reuse. No reuse across changed runtime/fixture/build/harness/case/env or across a time boundary; unavailable/expired/invalid evidence means fresh execution. No transitive inheritance. All selected pairs must be freshly completed or exactly proven before Golden passes; all other existing checks and the aggregate release gate remain mandatory. No extra runner jobs. Initial harness change qualifies all seven affected scenarios. Ordinary failed-then-fixed PR is the live reuse pilot; do not manufacture a failure for measurement.

## CI-OPT-D — standalone test-only baseline
A diff exclusively modifying registered standalone smoke scripts (or exclusively registered isolated ART case modules) with no release version bump has no product-runtime change. Keep immutable build, architecture, two compiled boots and exact edited test owners, but omit save snapshot and unrelated PWA/UI-copy suites. Select the PWA job only for a registered PWA test; run its specific script(s), not the remaining PWA tests. Direct mixed UI/PWA test edits do not incidentally trigger native writer checks. Register the actual battle-settings re-entry and lobby panorama jobs; campaign test edits do not automatically run the panorama. Version, runtime, shared fixtures/harness and mixed test families retain existing baseline. The proof scope key distinguishes the narrow route from version-bumped release coverage. All explicit manual full checks and required gate remain. No runtime source, visual assets or gameplay changes.
