# CI, этап 3 — минимальные сценарии и переиспользование проверенной сборки

Внедрено в main через PR #73 и #77 14.11.2026; игровая версия v114 сохранена. Причина: C4.10 потребовал 6:02 для документальной приёмки, 6:05 для выпускного PR и 7:24 для main. Полный diff PR повторно включал ранее проверенный код.

## Выбор сценария

| Изменения | Обязательные задания |
|---|---|
| Только документы в отдельном PR | Plan + gate |
| Документы после проверенного кода в том же PR | Проверка доказательства, скачивание и SHA-256 сборки, staging rehearsal + gate; прежние проверки наследуются |
| Только версия | Сборка/архитектура/быстрые контракты, golden обеих поставок, PWA update/offline/stall/fallback |
| Версия после проверенного кода | Те же release-проверки; остальные наследуются только при совпадении всех поведенческих входов |
| Только SW-шаблон | Build + golden + PWA |
| Изолированные карты Campaign 2.0 | Build + golden + PWA + все карты/жесты MED/LOW + целевой lifecycle карт MED/LOW/HIGH + perf |
| Изменение одного известного smoke-теста | Build + golden + PWA + задания, использующие этот тест |
| Общий движок, качество, модели, загрузчики, core/логика/экономика, общие стили, зависимости, CI, неизвестный или смешанный путь | Полный набор |
| Ручной workflow_dispatch | Полный набор, без наследования |

Campaign-сценарий допускает только явно перечисленные файлы карты, её UI/CSS/пресетов. `split.config.mjs` допускается лишь при добавлении точных строк новых campaign-модулей: существующие строки, порядок и иной код должны побайтно сохраняться. Изменения shared EngineHost, материалов, геометрических утилит, assets и сборки всегда выбирают full.

Для карты не требуется повторно снимать неизменённые карточки всех героев, анимации Муад-Диба и Arena. Их заменять только сокращённым общим тестом нельзя: новый целевой lifecycle действительно создаёт, рендерит и уничтожает карты L:0 и последней главы хроник. После прогрева сравнивает два отдельных прохода, проверяет освобождение сцены, один движок/контекст и отсутствие роста meshes/textures. Проверяются MED/LOW телефоны и HIGH desktop. Полный сценарий сохраняет прежние roster/battle lifecycle phone/desktop и все hero/cinematic проверки, а также включает целевой тест карт.

## Доказательство проверок

`ci-inputs.mjs` вычисляет SHA-256 по путям, режимам и Git blob ID **всех tracked-файлов кроме разрешённых документов**. Сюда входят исходники, ассеты, опубликованный root-базис A/B/SW/perf, package lock, инструменты и тесты/CI. Незакоммиченные изменения входов отклоняются. Отдельный behavior-key исключает только `dev/version.json`; поэтому изменение версии разрешает наследовать поведенческие проверки, но требует новой сборки, golden и PWA. Ни один иной вход этим исключением не покрывается.

Manifest сборки хранит оба ключа, schema, source SHA и исходный run ID. Проверка manifest сверяет текущие входы и все SHA-256 файлов, footer/version и SW cache. Повторно собираемые байты не выдаются за исходный проверенный артефакт.

Gate после успешных требуемых заданий и rehearsal публикует `dune-validation-receipt`: repository, PR, event, workflow run/attempt, source/head SHA, input keys, пройденное/унаследованное покрытие, ID и immutable ZIP digest сборки. Receipt и build хранятся 14 дней.

Для наследования выбирается **успешный run того же PR из того же репозитория и workflow**; fork, другой PR/ветка/workflow, иной attempt, неполное покрытие, неверный digest, изменённые inputs, повреждённый или истёкший artifact не подходят. Проверяются ZIP SHA-256 receipt и сборки; при извлечении сборки запрещены выход из каталога, symlink и дубликаты путей. При отсутствии пригодного доказательства выполняются необходимые проверки текущего diff. Это не выбор «последнего зелёного» артефакта по одному имени или номеру версии.

При точном совпадении ключа повторные browser/golden проверки пропускаются намеренно, сборка скачивается и проверяется заново. При совпадении только behavior-key выполняется release-сценарий, а ранее пройденные остальные проверки наследуются. Gate проверяет точный ожидаемый результат **каждого** задания: случайные skipped/cancelled/failed остаются ошибкой. Неполный план или отсутствие подтверждённого покрытия запрещает наследование.

## После merge

Main-push ищет PR, чей `merge_commit_sha` равен фактическому checkout SHA, с base main и same-repo head. Из него допускается только успешный PR-run **точного финального head SHA**. При совпадении полного input-key main скачивает ту же сборку, проверяет ZIP/files/provenance, репетирует staging и публикует её без повторных браузерных тестов. Другой merge tree, изменившийся baseline, CI или зависимости приводят к новому сценарию проверок.

Перед публикацией повторно читается актуальный main. Публикация может перейти через новые документационные коммиты только при том же input-key; изменения игровых/тестовых/сборочных входов блокируют устаревшую публикацию. Push root остаётся обычным fast-forward: гонка после проверки не перезаписывает чужие коммиты. Main runs не отменяют активную публикацию; устаревшие PR-итерации по-прежнему отменяются.

Изменение backend CI не повышает версию игры. Действующие approval/художественная приёмка сохраняются; merge остаётся отдельным действием. Автоматические branch-based Pages builds из настроек репозитория этим workflow не управляются.

## Проверка кандидата

Node-тесты проверяют выбор всех сценариев, реальный Git diff/переименования, input keys, dirty inputs, документацию после кода и version-only наследование; отказы доказательства при fork/stale/missing/altered данных и привязку к точному merge. Отдельно проверяется строгий gate и повреждённые ZIP hashes.

В GitHub первый run должен выполнить full, создать receipt и пройти новый lifecycle. Затем отдельный документационный коммит в том же PR проверяет реальный reuse без изменения игры. Итоговые run IDs и времена записываются в PR. Promotion main проверяется фикстурами точного/неверного merge; реальный push main выполняется после согласования PR.

## Фактическая проверка кандидата

Полный [CI #43597107294](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/43597107294) прошёл SUCCESS за **6:24** на коде `36f792455c9ba1e4e3aee4cdb1f88616a70c66dc`. Созданы immutable `dune-validated-build` и `dune-validation-receipt`. Новый campaign lifecycle прошёл на MED/LOW phone и HIGH desktop; длительность задания 52 с.

Replay действительного diff C4.10 (`f930524c` → `caef3769`) выбрал campaign и шесть необходимых групп; изменение split registry подтверждено как добавление только строк campaign-модулей.

Эта запись добавлена отдельным **только документационным** коммитом после успешного full. Его повторный CI проверяет реальное переиспользование в том же PR с игровым кодом. Итог повторного прогона фиксируется в [PR #73](https://github.com/mryandexxx-spec/Dgoh-game/pull/73), без изменения версии или игровых исходников.

## Обновление базы перед слиянием

Основная ветка обновлена до v114 / C4.11, main `61637885f2cb977cef6a506f83089122fee80719`. Изменения игры сохранены. Старое доказательство v113 неприменимо к новым входам: необходим свежий CI этого PR, затем main сможет использовать его exact artifact при совпадении фактического merge tree.

## Условие публикации после намеренных skipped

Первый main run после PR #73 (#43608836029) подтвердил reuse за 43 с, но GitHub пропустил deploy: неявный success() учитывал намеренно skipped задания в цепочке. Условие deploy теперь содержит явный status-check `!cancelled()` и требует `needs.plan.result == success` и `needs.gate.result == success`. Документы, PR, не-main ref, отмена или неуспешный gate не публикуются. Статический regression-тест закрепляет присутствие status-check и проверяет таблицу допустимых/запрещённых состояний.

Основание: [GitHub status-check functions](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#status-check-functions), [needs и skipped dependencies](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds).

## Подтверждённое включение в main

- PR #73 слит коммитом `0085973245f1a9f4bc4e89a4313842e50cbeca35`; его первый main reuse занял 43 с, но deploy был skipped из-за неявного status-check.
- PR #77 исправил условие публикации и слит коммитом `67244cc56cb0bfa5282dcec2ed2598767ac35fa7`. Полный PR CI [#43611019274](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/43611019274) SUCCESS.
- Реальный [main CI #43611761072](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/43611761072) **SUCCESS за 77 с**, включая reuse, gate и **[Pages publish SUCCESS](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/43611761072/job/132498341863)**. Повторные browser/golden задания намеренно skipped с подтверждённым покрытием.
- Скачана точная сборка из PR-run #43611019274, ZIP и все 188 файлов проверены; current-main guard и byte-for-byte staging прошли. Опубликованная игра осталась **v114 · 41ae5b6ad1**. Это проверка настоящей публикации, а не только dry-run или fixtures.


## CI-OPT-G — focused execution topology (candidate)

The existing focused selector remains authoritative. Its commands are expanded only where SHOP-ART already defines independent case/format invocations; both viewports and all existing selected assertions remain. The planner partitions the exact atomic command list deterministically using measured scheduling estimates, capped at ten runners. The independent Golden job retains its original name and save/full-regression contracts. Focused matrix workers use the same verified immutable build. Each worker uploads an exact current-attempt command completion receipt only after every selected invocation (including its ART proof) passes. The existing required gate independently recomputes the partition, requires the matrix result, checks every receipt against the checkout/input fingerprint/build manifest/run/attempt, then certifies the original validation receipt with the focused proof summary. Missing, duplicate, stale, skipped or failed results cannot certify a release. Exact reuse skips the matrix with the existing input and coverage proof; manual full regression is still explicit only.

ART receipt and visual evidence filenames are shard/attempt-specific. Prior ART proof remains fresh-only, same-repo/PR/base/workflow and exact-key bound, never transitive; both old unsharded and new isolated receipts are read, overlapping entries rejected. Current attempt completion proofs are retained seven days; ART receipts and screenshots retain prior policy. If rerunning a matrix, use a complete workflow rerun when prior successful shard evidence is from another attempt: partial attempts must not silently mix proofs. Do not trigger full regression to test CI. CI-only changes do not bump the game version. Real replay tests record the RAID/Ix/Legend diff inputs and exact partition. No timing improvement is certified until a real comparable run is measured.


## CI-OPT-G2 — explicit focused owners and scoped paint proof

Previously scheduled standalone focused CLI scripts have exact registered invocations (source-only or both compiled formats). A diff containing only registered focused test files and documentation may select the mandatory compiled boot plus those exact invocations, with the immutable build and aggregate gate. Shared test helpers, fixtures, unknown test paths, version edits, runtime changes and candidate router changes do not qualify for that shortcut. Mixed changes retain all prior source coverage and run directly edited registered scripts themselves. The planner's qualification tests check that registered standalone owners are tracked and are not statically imported by another test; any newly shared owner must be removed from this narrow registry or given an explicit dependency contract. No generic dynamic-dependency inference is claimed.

A scoped CSS proof is restricted to the entire diff of reviewed mode stylesheet(s) (plus docs/version), changing only existing simple paint values inside exact top-level roster/raid/squad/battle-result selectors. The before/after skeleton must be byte-identical outside values. Complex selectors, unknown syntax, media-block edits, geometry, property/rule additions, global sheets, imports and mixed runtime edits retain old routing. Proven paint edits keep the build, boot, both save formats, PWA, exact ART domain(s) and dedicated affected mode acceptance, skipping unrelated global HUD and gear/recycler/item browser jobs only. The proof is bound to the exact diff, plan/receipt scope, recomputed at worker and gate; no full fallback. Candidate registry/proof changes bootstrap representative direct and ART contracts in the same qualification run. Historic broad RAID/Legend/Ix coverage remains the lower bound for those real diffs. No live speed claim until comparable task runs.
