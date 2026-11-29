# GFX-2.0 — Cinematic Dune: визуальный аудит и дорожная карта

**Статус:** план одобрен владельцем 24.11.2026 («План нравится. Давай по нему начнем работать в новом чате»). GFX-01 — [Art Bible](GFX_01_ART_BIBLE.md), закрыт: [PR #297](https://github.com/mryandexxx-spec/Dgoh-game/pull/297), [CI SUCCESS](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45477692140), merge cc141e17. GFX-02 — [интерактивный HTML-прототип D](gfx_02_showcase_d.html) утверждён владельцем («Ок, делаем», 24.11.2026); первый runtime-пилот Дункана (D) принят и слит в main как v157 ([PR #299](https://github.com/mryandexxx-spec/Dgoh-game/pull/299), merge 991cf825). Второй пилот молодого Барона слит как v158 ([PR #301](https://github.com/mryandexxx-spec/Dgoh-game/pull/301), merge 533338f3, [CI SUCCESS](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45505592598)). Владелец 25.11.2026 инициировал GFX-03; физические MED/LOW замеры, отдельная оценка кнопок и финальная художественная приёмка не подтверждены. Конкретные макеты и визуальные решения проходят отдельное согласование. База аудита: v156, main 9f04fed6, [UI-10](UI10_FACTION_SHOWCASE.md), [PR #295](https://github.com/mryandexxx-spec/Dgoh-game/pull/295), [CI](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45466003391).

## Актуальный статус экранов — обязательный приоритет (28.11.2026)

**Решение владельца:** карточка героя — исходная точка всего графического реворка, а не следующий этап. Календарь и ежедневные задания тоже уже переработаны. Не предлагать заново их художественное проектирование. Этот реестр имеет приоритет над прежними handoff, предложениями ассистента, историческими кандидатами и комментариями в Issues #319/#350.

| Экран | Статус | Основание |
|---|---|---|
| Карточка героя (3D, развитие, окружения) | ЗАКРЫТ ДЛЯ ПОВТОРНОГО РЕВОРКА | GFX-02/03/05, GLOBAL-03 #342; подтверждение владельца 28.11 |
| Календарь | ЗАКРЫТ ДЛЯ ПОВТОРНОГО РЕВОРКА | GLOBAL-04 #343, подтверждение владельца 28.11 |
| Ежедневные задания | ЗАКРЫТ ДЛЯ ПОВТОРНОГО РЕВОРКА | GLOBAL-04 #343, подтверждение владельца 28.11 |
| Лавки | Принятый художественный референс | #339 |
| Ростер | Закрыт, физическая приёмка R5.6 | #349 / #319 |
| Кампания | R3.1 интегрирован, v164 опубликована | #351 / #350; физическая приёмка ещё открыта |
| 3D-карты кампании | Отдельный отложенный этап | Решение владельца; не смешивать с UI |
| Лагерь | Отдельный design gate | GLOBAL-08/LOBBY, восстановить фактическое состояние перед продолжением |
| Прочие режимы GLOBAL-05–07 | Техническая унификация выполнена; не считать автоматически художественно принятыми | #344–346; выбирать следующий ещё не принятый экран по актуальным решениям владельца |

Закрытие для повторного реворка не означает, что все технические сценарии/физические замеры проверены. Допускаются адресные исправления подтверждённых дефектов и отдельно утверждённые работы с моделями/3D. Не открывать закрытые экраны из-за нового референса или старого handoff. Перед рекомендацией следующего этапа сверить этот реестр, свежие решения владельца и открытые Issues/PR; не назначать HERO-CARD, CALENDAR или DAILY повторно без явного запроса владельца.

## 1. Диагноз
Владелец после UI-10: «В целом, да, все получилось. Но не покидает ощущение 2д сайтика на адоб флеше из 2002 года». Индивидуальность фракций — удачное решение, сохраняем; проблема в композиции, а не отсутствии картинок. Аудит кода, качественная экспертная оценка, не замер визуального качества. Свежего скриншота v156 с устройства в аудите не было; физические MED/LOW замеры не подтверждены.

| Симптом | Причина / ориентир в коде | Решение |
|---|---|---|
| Ощущение сайта | Трёхколоночный каркас, многочисленные вложенные прямоугольники, бордеры, градиенты: styles/hero-card.css, styles/ui06-hero.css, ui/hero-card.js | Единый полноэкранный кадр, информационные группы через типографику и отступы, не новые рамки |
| Плоская театральная декорация | HeroStage: 512×512 WebP, billboard, направленный к камере; фон меняется, пространство почти нет | Гибрид 3D + дальний художественный план, перспектива и контактная тень |
| Герой оторван от окружения | Универсальный круглый подиум, общий HDR/световой каркас, тематический цвет не гарантирует совпадение направления света | Реальный пол, согласованные key/fill/rim, PBR, отражения и запечённые тени |
| Дешёвая декоративность | Излишние обводки, свечение, конкурирующие акценты, смесь старых и новых ассетов | Сдержанная иерархия, единый масштаб деталей, контролируемый контраст |
| Неоднородный ростер | Авторские модели соседствуют с упрощёнными процедурными, неодинаковые материалы и силуэты | Библиотека игровых моделей, постепенная замена после эталонного среза |

Ориентиры (анализ принципов, не разрешение копировать интерфейс/ассеты): SWGOH — прямой доступ к развитию; Honkai: Star Rail и Wuthering Waves — герой в центре единой композиции и свободное пространство; Destiny 2 — научно-фантастическая типографика и экипировка; RAID: Shadow Legends — реалистичные персонажи и материалы; Zenless Zone Zero — индивидуальный графический язык, переходы и feedback. Референсы для GFX-01 следует собрать с конкретными кадрами и ссылками, не выдавать концепт за рабочий рендер.

## 2. Художественная цель — Cinematic Dune
Монументальная, сдержанная научная фантастика: крупные формы, правдоподобные материалы, выразительные силуэты, кинематографический свет. Не фэнтезийное золото на каждом элементе, не кислотный киберпанк, не голограммы и свечение ради свечения. Герой — основной визуальный объект; имя и мощь важнее второстепенных подписей. Inter остаётся базой. Информационные блоки поверх цельной сцены, умеренные затемняющие подложки по контрасту, рамки только там, где они несут смысл (тир, доступность, выделение). Одна навигационная структура для всех тем, семантические цвета не перекрашивать. Ульта легенды закреплена, все действия прокачки и ДП доступны. Легенды отличаются постановкой, не перегруженным декором.

Гибридное окружение: дальний matte painting (без запечённого UI/героя), средний/передний план из компактной настоящей геометрии, реальный пол с PBR и контактной тенью. Подиум заменить площадкой локации. Свет должен совпадать с художественным планом. Параллакс/перекрытия только в пределах пользы и бюджета, не обязательный эффект. На LOW сохранить композицию и читаемость, не превращать сцену в другую стилистику.

| Фракция | Средний/передний план |
|---|---|
| Фримены / Арракис | Песок, скалы, стены ситча |
| Атрейдес / Каладан | Каменная терраса, колонны, знамёна, прохладный морской свет |
| Харконнен / Гьеди Прайм | Металлическая площадка, монолитные стены, жёсткий почти монохромный свет |
| Коррино / Кайтэйн | Дворцовый пол, массивные колонны, сдержанное золото |
| Бене Гессерит / Валлах IX | Каменные арки, приглушённый свет, тёмный текстиль |
| Мыслящие машины | Металлические конструкции, энергетические каналы, холодный свет |

Сохранить ключи UI-10 и визуальные overrides (Муад'Диб — frem, Джессика — atr, легендарный Барон — hark), не связывать тему с save или боевыми правилами.

## 3. Производственный процесс AI + 3D
1. Art Bible: общий визуальный язык, материалы, свет, типографика, масштаб деталей, примеры «да/нет».
2. AI concept art: OpenAI Image Generation для концептов, фонов и референсов; отдельные пригодные для производства ассеты, не готовый скриншот с нарисованными кнопками.
3. 3D production: Meshy для кандидатов моделей, оружия, пропсов и архитектуры; Blender для ручной доводки, постановки, UV, ретопологии, рига и baking. Генерация не гарантирует готовность для runtime.
4. PBR: Substance 3D Sampler как опциональный инструмент; Poly Haven/ambientCG как источники материалов и HDRI с проверкой лицензии. Albedo/normal/roughness/metal/AO, согласованная экспозиция и свет. Mixamo — возможный источник клипов после проверки прав и ретаргетинга.
5. Mobile: LOD при необходимости, KTX2/JPEG fallback, собственный DGM/GLB source pipeline, сокращение материалов/draw calls, ленивые загрузки, один активный набор ресурсов, provenance и лицензии. Никаких закупок/платных генераций без согласованного расхода; проверить разрешение на встраивание в публичную PWA. Не копировать чужие игровые/киношные ассеты.
6. Visual QA: реальные кадры Babylon.js и сравнение с референсом и baseline, а не только AI-превью, build или зелёный CI.

Не менять Babylon.js: текущий WebGL-стек поддерживает необходимую технику. Не добавлять второй engine/canvas/RAF, WebGPU или новый UI framework. Использовать текущие B3, EngineHost, GameScene, загрузчики и quality.js.

## 4. ДК и зависимости

| Этап | Результат и критерий закрытия | Статус |
|---|---|---|
| GFX-01 — Art Bible | Конкретные референсы, принципы/антипримеры, стандарты UI, композиции, 3D, материалов, освещения, motion, иконок, единая мобильная приёмка; зафиксировать документ | Закрыт: PR #297, CI SUCCESS |
| GFX-02 — Hero Showcase 2.0 | Три функциональных макета A/B/C для Дункана и молодого Барона, выбор владельцем, рабочий HTML и затем настоящий Babylon-пилот; крупный герой, минимум рамок, все функции развития, два размера | Оба пилота слиты (v157/v158); физические замеры и кнопки остаются открыты |
| GFX-03 — Faction Environments 3D | После подтверждения пилота масштабировать гибридные окружения на все шесть фракций общими материалами/геометрией, проверить переходы и ресурсы | Переоткрыт владельцем: GFX-03/FIX #315, v162 кандидат |
| GFX-04 — Character Quality | Приоритизированные партии слабых процедурных героев, качественные лица/силуэты/костюмы, совместимые риги и анимации, in-game A/B | Отложен владельцем до возобновления Meshy |
| GFX-05 — Cinematic Motion | Индивидуальные idle, короткие переходы, улучшения/звёзды/ДП, режиссура легенд; отмена при быстрых действиях, reduced motion, без влияния на симуляцию | A–C приняты, v161; D: 52/52 на v162, художественный контроль выполнен, PR #318; физический iPhone открыт |
| GFX-06 — Global Visual Consistency | Применить проверенный язык к ростеру, магазинам, заданиям, кампаниям, боям и другим экранам; лагерь/главный экран только после отдельного разрешения согласно действующей ДК | После GFX-02–05 |

Не размазывать пилот на весь ростер. Дункан (Каладан) и молодой Барон (Гьеди Прайм) уже имеют авторские модели и контрастные стили. Сначала на существующих моделях изолировать вклад композиции, пола и света; не менять одновременно модели, камеру, UI и эффекты без раздельного сравнения. GFX-02 включает минимальное объёмное окружение как вертикальный срез, GFX-03 — тиражирование. Не тратить время на бесконечный аудит.

### GFX-02 — результат первого Babylon-пилота (v157)

- [PR #299](https://github.com/mryandexxx-spec/Dgoh-game/pull/299), merge 991cf825; [обязательный CI](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45500984420) и [адресная QA](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45500989547) успешны. На 844×390/667×375 MED/LOW все 6 слотов видимы. Проверены кадры MED; UI в полном разрешении, масштаб 0.78 только пилот MED/LOW, DoF отключён только мобильному MED.
- MED/667: три пары SwiftShader, медиана p95 158.7→163.7 мс (+3.2%), draw calls 31–33→25, RT+depth+backbuffer 22.01→21.08 МБ, пиксели проходов 0.94–0.99→0.74 М. MED/844 25 draw calls и 25.54 МБ; LOW 15 draw calls и 9.82/12.50 МБ. Один WebGL, без ошибок и роста ресурсов после прогрева.
- Открыто: реальная производительность Safari/PWA, чёткость модели, холодные компиляции и время входа в бой (диагностические пороги также превышались на v156; в последнем CI показатели выросли). Не считать программный рендер доказательством физического FPS. Не расширять на весь ростер до второго пилота и окончательной приёмки.
- Следующий шаг: молодой Барон, контрастная постановка Гьеди Прайм с общим UI D и соблюдением бюджета.

### Варианты GFX-02 на согласование
A — Cinematic Minimalism: минимум контейнеров, цельный кадр и герой, атмосферная сцена.
B — Imperial Dossier: премиальное досье, выразительная типографика и структурированные данные.
C — Immersive 3D: максимальная интеграция UI в сцену при сохранении доступности.
Рекомендация ассистента — A с элементами C; это не отдельно утверждённый макет. Представить все три, сначала в двух фракциях, не генерировать все шесть новых сцен до выбора. Функциональный HTML с переключением, состояния обычного/закрытого героя, ДП/легенды, проверка 844×390 и 667×375.

## 5. Приёмка и ограничения
- Экран iPhone PWA/Safari только landscape, без общего скролла; допускается внутренний скролл компонентов. Safe areas, доступные touch targets, focus, contrast, длинные русские имена и значения.
- Не терять: навигацию между героями, роли/фракции, умения, закреплённую ульту, шесть слотов/состояния экипировки, уровни, звёзды/осколки, ДП, статы, биографию, доступные/недоступные действия. Сохранения, экономика, RNG, боевой код и Web Locks вне объёма.
- Один EngineHost, один WebGL context, lifecycle/dispose и offline fallback. HIGH/MED/LOW через quality.js; MED — основная мобильная цель; LOW — без лишних FX. Не добавлять непрерывные дорогие эффекты.
- Снимать сравнимые A/B на текущей базе (v156 на дату аудита, актуальную версию уточнить перед реализацией), 844×390 и 667×375, минимум MED/LOW, одинаковый герой/состояние/качество. Проверить реальные кадры, соответствие света, отсутствие подиума-наклейки, читаемость и композицию.
- Замерить frame time/p95, draw calls, GPU/RT memory, загрузку, ресурсные циклы; рост >10% по действующим бюджетам ARCHITECTURE.md требует согласования. Софтварный WebGL — не доказательство производительности на iPhone. Физическая приёмка и нагрев остаются отдельным пунктом.
- CI: текущий diff-sensitive процесс — короткий smoke плюс затронутые UI/3D/PWA проверки, обязательная strict architecture; полный регресс только при действительной необходимости по правилам. Не обходить проверки. Код в отдельных ветках, PR, merge после зелёных обязательных проверок; визуальные эталоны не обновлять без согласования.
- GFX-01 не требует изменения runtime или версии. После макетов GFX-02 — реальная разработка, а не новый круг общих концептов.

## 6. Связь с прежними документами
[GRAPHICS_ASSETS_ROADMAP.md](GRAPHICS_ASSETS_ROADMAP.md) сохраняет правила лицензий, оптимизации и перспективу арен/моделей. GFX-2.0 — актуальная утверждённая визуальная инициатива, не отменяет прежние технические ограничения и не открывает заново ARCH-01/02. [UI10_FACTION_SHOWCASE.md](UI10_FACTION_SHOWCASE.md) — действующая база фракций; не откатывать её целиком. [PROJECT_INSTRUCTIONS.md](PROJECT_INSTRUCTIONS.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [AI_WORKFLOW.md](../../docs/AI_WORKFLOW.md) — обязательны.

**Переход в новый чат:** «Dune GoH — GFX-03. Восстанови контекст из актуального main, GFX_2_0_ROADMAP.md и текущего PR GFX-03; продолжи масштабирование окружений после согласования макета.»

### GFX-03 — первый пакет (25.11.2026)

[Интерактивный макет шести миров](gfx_03_environments.html) содержит существующие UI-10 plates, условный силуэт, CSS-пол и переключатели 844×390/667×375, подиум/гибрид, HUD и fallback. Это схема композиции, не Babylon и не сравнение реальных кадров. Каладан и Гьеди Прайм — контрольные направления; их runtime не менять без отдельного основания.

- Развязать `heroShowcasePilot(id)` (утверждённый UI D и особая камера/DPR) от выбора физического окружения по `heroThemeKey`. Не расширять D на легенд, закрытых и ДП без отдельной функциональной приёмки; сначала окружения. Существующие overrides сохраняются.
- Общий физический пол и опциональная кромка: frem — песчаник/песок без прямого борта; cor — полированный камень и сдержанная латунная вставка; bg — тёмный камень без борта; mach — холодные металлические панели и неэмиссивная вставка. Не дублировать монолиты/арки из plate. Сохранить исходные настройки обоих пилотов. Текстуры: текущий tile 256² и существующие генераторы groundCanvas для sand/rock; выбрать механизм с одним активным атласом, не менять общую geometry.js без необходимости. Установить receiveShadows по профилю и проверить фактическую контактную тень; не обещать её по наличию floor mesh.
- После согласования: кандидат runtime отдельно; расширить действующий 3D smoke переходами все шесть тем, включая пилоты ↔ остальные, same-world, overrides, закрытие/re-entry, stale texture и отказ plate; проверить одну активную plate и стабильные meshes/materials/textures. Не переписывать golden. A/B v158, 844×390 и 667×375 MED/LOW, HIGH desktop при затронутом виде. Сохранить существующий DGM, профиль, offline fallback, один EngineHost. Никаких новых runtime ассетов, сетевых зависимостей или CI jobs в первом пакете.
- Перед merge runtime обязательны зелёный CI, визуальная проверка реального WebGL и сравнение бюджетов; >10% требует согласования. Физический Safari остаётся отдельно отмеченной неизвестностью. Сохранения, экономика, бой, лагерь и редизайн кнопок вне объёма. Локальный git clone недоступен (DNS); тест браузера макета и runtime пока не выполнен.

**25.11.2026 — владелец согласовал макет («Вроде оно, да. Внедряй»).** Кандидат v159: шесть физических миров, общий изменяемый PBR-атлас, опциональная кромка, независимость от allowlist UI D; smoke расширен. Фактические A/B, CI и физический iPhone ещё не подтверждены. Merge только после обязательных проверок и сравнения бюджетов.

### GFX-03 — инженерная приёмка и merge v159 (25.11.2026)

[PR #302](https://github.com/mryandexxx-spec/Dgoh-game/pull/302) слит, squash `e65e83a9`; [обязательный CI](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45556836304) SUCCESS. [A/B](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45556844810): шесть миров, 844/667 MED/LOW и HIGH desktop, память без роста, draw calls MED/LOW не выросли. Три исходных p95 выброса перепроверены тремя парами с чередованием порядка: [повторная QA](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45558321342) SUCCESS, медианы Стилгар 109.4→106.6 мс, Мохиам 100→87.1, Шаддам 110.6→100.4; порог +10% пройден. Визуально просмотрены MED844 и LOW667; отдельные стыки пола и слабые модели остаются. Физический iPhone и фактическая публикация на момент merge не подтверждены. Следующий этап GFX-04 — качество персонажей; не распространять UI D или менять кнопки без отдельной приёмки.


### GFX-05 — Cinematic Motion (25.11.2026)
GFX-04 отложен до возобновления Meshy. Только duncan и muaddib. Исследование [GFX_05_CINEMATIC_MOTION.md](GFX_05_CINEMATIC_MOTION.md), лаборатория [PR #310](https://github.com/mryandexxx-spec/Dgoh-game/pull/310), первый проход отклонён, второй — Long-look / Watchful. Реальные 30Hz MP4 [CI 45658515635](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45658515635), владелец оценил положительно («Прикольно»). B реализует idle/gesture/pose, без новых ассетов и изменения боевых карт; LOW/reduced — статичная поза. Кандидат v160, не считать релизом или пройденной runtime QA до проверки. C — переходы и события развития, D — финальная приёмка. Физический iPhone открыт.

### GFX-05/C — кандидат v161
B слит [PR #311](https://github.com/mryandexxx-spec/Dgoh-game/pull/311). C — короткий вход и подтверждённые акценты Дункана и Муад’Диба без новых ассетов, сохранений или боя. Существующие окна развития сохранены; перекрытые события не переигрываются. D — фактическая художественная и техническая QA; не считать C релизом до подтверждения.


### GFX-05/C — приёмка и merge v161 (25.11.2026)
[PR #312](https://github.com/mryandexxx-spec/Dgoh-game/pull/312), squash `a7254098`; [обязательный CI](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45680904402) SUCCESS; [финальная художественная QA](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45680968744) SUCCESS. Просмотрены реальные последовательности Дункана и Муад’Диба и окна звёзд/ДП: короткий вход, стабильный LOW, сдержанные акценты; старые иллюстрации диалогов остаются за пределами C. [Контроль A/A/B](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45684753047), 4 тройки по 600 кадров после 120 warm-up: Муад LOW667 +1.2%, Дункан MED667 −2.3%, Дункан LOW844 +0.3%, стабильные ресурсы, допуск +10% соблюдён. Прежние короткие выбросы не воспроизведены. Физический iPhone не проверен, публикация на момент merge не подтверждена. Следующий GFX-05/D: реальные успешные/отказанные verified upgrade/craft операции, повторный mount, drag/overlay, reduced/fallback, проверка финального артефакта. Не расширять пилоты без решения владельца.

### GFX-03/FIX — v162 (25.11.2026)
Владелец отклонил неполное распространение графики v159. [Issue #315](https://github.com/mryandexxx-spec/Dgoh-game/issues/315): общий каркас D/фракционная палитра, масштаб и свет, универсальный короткий вход и подтверждённый feedback. Индивидуальные GFX-05 clips/коррекции головы только у исходных двух героев; безопасные общие эффекты не подменяют GFX-04. Кандидат использует существующую геометрию, атлас и источники света, без изменений экономики/сейвов/боя. До merge обязательны exact-head CI, реальные кадры всего ростера (включая легенду/ДП/locked), A/B 844/667 MED/LOW и HIGH, сравнение бюджетов, художественная критика. Приёмка физического Safari отдельно. Не закрывать по одному зелёному CI.


### GFX-05/D — финальный контроль пилотов (26.11.2026)
[PR #318](https://github.com/mryandexxx-spec/Dgoh-game/pull/318) сохраняет адресный регрессионный тест `dev/tests/smoke/gfx05d-verified.mjs`. [v161: 52/52](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45697051216); после GFX-03/FIX [v162: 52/52](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45771407606) на MED/LOW 844×390 и 667×375. Настоящий Web Locks writer, подтверждённые level/craft-all/star/relic, отклонённые повторные craft и star-max, отсутствие replay при повторном открытии и отключение нового motion при reduced. Проверка считывает подтверждённые байты непосредственно при сигнале, не смешивая их с поздними фоновыми записями. Рендеры v162 (20 реальных кадров): модели и композиция карточек сохранены, закреплённая ульта доступна; мультяшные портреты/мышонок и плотное окно ДП Дункана на 667×375 остаются визуальным долгом GFX-06. Старые CSS-эффекты окон не входят в доказательство отключения нового motion. Доказательства motion/budget из C сохраняются; эти новые кадры не заменяют отдельные динамические замеры и физический iPhone. v162 опубликован в репозитории коммитом `bbdb58b4`; повторный runtime релиз не нужен (тесты/документация). Временный workflow не переносить в main. Следующий GFX-06 — макеты согласовать отдельно; GFX-04 остаётся отложен.

### GFX-06 — производственный конвейер (26.11.2026)
Владелец отклонил R13/A-Art и поручил подключить skills и инструменты, затем подготовить план. [GFX-06/PIPELINE](GFX_06_UI_PIPELINE.md): семь этапов от восстановления исходного референса до интеграции. PIPELINE-01 — три адаптированных навыка, routing, Pillow и утилита сравнения; локально 2/2 unit tests, self-diff 844×390 = 0. Платный fal пока не запускался. Следом PIPELINE-02. Runtime и существующие 3D-карты не изменены.

### GFX-06 — ART-PROD reset (26.11.2026)
[ART-PROD production handoff](GFX_06_ART_PROD.md) — актуальная последовательность после неудачной художественной серии R13/A-Art1–5. Art4 — функциональный прототип, Art5 отклонён. PIPELINE-01 merged #320. Следующий шаг ART-PROD-01: контролируемый fal layer decomposition test, затем исправление импорта Figma и мастер до переноса в HTML. Источники и архивы сохранены в Библиотеке, ссылки/хеши в handoff. UI-IX-01 #321 — мастерская из лагеря, отдельно. Runtime не изменён.


### GFX-06/GLOBAL — rollout approved 27.11.2026
Owner accepted SHOP-POSTRELEASE (#339, #338) with minor visual imperfections: «Чуть криво, но пойдёт. На все остальные элементы игры давай внедрять». Main release e6328d36; verified CI 45907498942 and Pages 45907650915. Transfer the approved shop language, not its literal layout, across the game. Existing faction-specific hero scenes, 3D campaign maps, original semantic colors, save/economy and one-screen mobile rule are mandatory. The original request covered all elements; owner explicitly excluded lobby on 27.11.2026 at GLOBAL-07 start (separate design gate); do not replace the 3D maps or character environments with a flat backdrop. Use screen-specific functional composition, no global CSS blanket or mandatory gold border everywhere.

| Package | Scope | Gate |
|---|---|---|
| GLOBAL-01 | Common resource art in HUD amounts, reward tiles, calendar, daily rewards, info and upgrade costs; reuse approved shop assets, existing four currencies unchanged | exact asset parity; actual screens at 844/667; focused CI |
| GLOBAL-02 | Shared physical UI components, action buttons, tabs, selectors, dialogs and pagination; establish variants incl disabled/focus | screen-specific layouts, actual touch/keyboard and long text |
| GLOBAL-03 | Roster and character detail, skills, equipment, memory; preserve faction environments and 3D | actual hero/locked/legend states, no slot/action regressions |
| GLOBAL-04 | Daily quests, calendar, profile, feats, rewards, inbox | actual claim/locked states; no economic changes |
| GLOBAL-05 | Campaign navigation, chapter and mission UI, raid, Jihad and events; preserve 3D maps | actual flows, map and HUD safety |
| GLOBAL-06 | Battle UI, battle result and squad selection; no changes to simulation | real combat checks and readability |
| GLOBAL-07 | Remaining utilities: Ix recycler, rules, save/transfer surfaces; no lobby changes | actual two-size frames and native controls; focused CI, physical iPhone separately |
| GLOBAL-08/LOBBY | Separate lobby/camp UX and art design, including review of workshop placement | functional alternatives and owner-approved mockup before runtime; preserve 3D and access to all rooms |

GLOBAL-01 candidate reuses 14 shop artworks globally and unifies the calendar's water/glowglobe with existing art. All six rendering surfaces checked for each of 16 keys; approved Solari/Soostone retained. Missing art (core, tleilax_matrix, null_cell, shard, other equipment and quest/skill/nav symbols) remains explicitly pending; do not substitute unrelated imagery. No original files changed. Subsequent packages require own visual QA and green CI before merge.


### GLOBAL-01 completed / GLOBAL-02 candidate
GLOBAL-01 merged #340 at 0654bec6, required CI 45908207859 and main CI 45943884465 green, published Pages 45944006851 (5af74b43). 12 actual screenshot review frames from both builds saved in Library. Existing notification overlap and supply/progress overlap deferred to GLOBAL-04. GLOBAL-02 begins with explicitly scoped component adapters (daily/calendar, feats, trials and standard resource info sheets), using the accepted shop primary texture, bronze rail and restrained inactive/focus states. The shop itself and combat/faction-specific/semantic purchase or simulation controls are not restyled by this package. Layout and interaction handlers unchanged. Remaining screen-specific adapters are applied during GLOBAL-03 through GLOBAL-07; do not mark whole-game rollout complete from this candidate. Actual two-size evidence and CI required.


### GLOBAL-02 complete / GLOBAL-03 candidate
GLOBAL-02 merged #341 at 26c9ab4b, exact-head CI 45944394257 and main CI 45945860824 SUCCESS, Pages 45945984332 published 5b77df4b. GLOBAL-03 adapts the accepted material vocabulary to roster filters, circular portrait labels/progress, faction-specific controls, skill levels, equipment, dossier and Other Memory. Reuse existing button artwork only on neutral acknowledgements; preserve faction palette, tier/DP/legend semantics, actual 3D scenes, layout, actions and save/economy. No new art or runtime dependencies in this first candidate; remaining procedural art is not claimed replaced. Browser regression captures actual hero/locked/legend, skill/equipment/memory/dossier and roster filter at both landscape sizes. Exact-head CI and actual screenshot critique are gates; do not mark complete before both.

- GLOBAL-03 visual gate (CI 45949037468, exact head `0e8e652`): all technical checks passed, but direct frame review rejected overlapping corner reward notifications in roster and clipped legend equipment at 844×390 / 667×375. Follow-up fixes reserve equipment and legend controls, suppress notifications only on roster without changing the queue, and require native hit/geometry checks. Acceptance still pending fresh CI and frame review. Procedural portraits/equipment remain a separate asset-production gap.

- Follow-up CI 45950343558: gear and fixed legend controls passed the native hit test, but compact ordinary skill scrollport was only 30px high. Compact legend now reclaims vertical space from its level/star scrollport and footer; test requires one complete native-tappable ordinary skill row and captures the candidate before assertions. No release until green and inspected frames.

- CI 45952690548 rejected at 844×390: ordinary skill area 45px versus a 56px row, confirmed by the captured legend screenshot (gear and both pinned controls passed). Replace the earlier compact-only adjustment with explicit 50/48px skill rows and reclaim vertical space at both landscape sizes. Keep all six gear hits, pinned hits and full ordinary row assertion; log component rectangles at each viewport. Visual acceptance pending.


### GLOBAL-04 candidate — Imperial archive
GLOBAL-03 merged #342 at 36ffc2b1, main CI 45956231914 SUCCESS, Pages 45956418325 published bdacd75a. GLOBAL-04 uses the same authored primary texture and material vocabulary on daily/calendar, profile, feats, ordinary reward receipts and the existing corner notification queue. Supply art is bounded to its available height; reward chips no longer share the quest action column. On daily/feats the corner queue is suppressed without dismissal, and returns on exit. Existing identity/rarity states, all actions and save/economy untouched; battle and simulation receipts excluded. New browser coverage exercises real verified quest, supply, calendar and feat claims on isolated fixture plus profile cosmetics and notification visibility/dismissal at both landscape sizes. Exact-head green CI and actual frame review required; no new art or physical iPhone acceptance claimed.

- GLOBAL-04 visual review, CI 45965669822 exact head 0073a51c: green native claims and all technical checks; reviewed index 844/667 montage (32 frames). Supply illustration and quest rows fit; calendar, profile and claim receipts render. Rejected remaining transient calendar receipt visually covering profile/feat content and clipped third corner notification. Scope status to originating archive, keep same-screen receipt and aria status; landscape inbox exposes two complete cards with remaining count, queue unchanged. Tighten neutral receipt width; mascot/procedural portraits and missing art remain explicitly outside this refinement. Require fresh exact-head CI and screenshots before merge.

### GLOBAL-04 accepted / GLOBAL-05 candidate
GLOBAL-04 merged #343 at 30d4fc91; exact-head CI 45967308924 green, 32 real frames reviewed and accepted; final montage in Library. GLOBAL-05 adapts campaign cover selection, chapter rail, mission detail and action surfaces, raid, legend journeys and Jihad UI. Preserve all 21 3D maps, camera, route geometry, resource costs, gating and simulation. Router adds presentation-only view tag; notification queue hidden on expedition views without deleting entries. Existing cover symbols retained, no new art claimed. Actual two-size capture and native navigation including same-canvas identity across mission tabs required; exact-head CI and screenshot review before merge. Physical iPhone remains separate.

- GLOBAL-05 first candidate CI 45969275775 green; direct 30 index frame review rejected empty symbolic cover panels, small battle CTA and viewport scroll taking HUD offscreen in raid/journey/Jihad. Reuse existing Atreides and machine environment plates only in navigation covers, tighten mission layout and keep header fixed in flow with internal expedition scrolling. Journey requirement and stage panels scroll independently. Add actual Jihad difficulty/disk selection and map/energy captures (isolated fixture), assert HUD remains visible. Existing 3D maps untouched. New exact-head CI and actual frame review required.

- CI 45972355745 exact head 315773a0 green, 38 actual index frames at 844×390 and 667×375 reviewed. Illustrated covers, retained live map canvases, chapter/mission controls, raid selection and journey scrollports accepted; both viewport boundaries pass. One remaining visual defect: disk-install receipt overlays Jihad energy modal, including price line. Distinguish dialog-origin status from underlying screen; hide stale receipt only on a different dialog, keep dialog feedback and native controls. Add deterministic immediate disk→energy native flow and screenshot. Final acceptance awaits exact-head CI and actual frame review. Original low-poly maps, procedural portraits and physical iPhone acceptance remain separate.

### GLOBAL-06 candidate — combat command deck
GLOBAL-05 merged [#344](https://github.com/mryandexxx-spec/Dgoh-game/pull/344), main `2933ba90`. GLOBAL-06 uses scoped presentation adapters for squad selection, PKG9 and legacy combat controls, battle information/settings, and settled results. Existing ability art, legendary states, targeting, health/shield/turn meters, 3D geometry, combat logic, entry costs, reward checkpoints and save formats remain unchanged. Preserve green entry, red retreat/defeat and faction identity. Native browser acceptance on both compiled formats and both landscape sizes: select/clear squad, actual 3D battle and ability, drawer, FPS setting, retreat, re-entry and real auto victory; capture actual frames. Candidate only until exact-head CI and actual frame review pass. Physical iPhone and separate raid/fallback visual evidence remain open.

- GLOBAL-06 first candidate exact-head CI [45988785549](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45988785549) SUCCESS, 28 actual frames across index and standalone reviewed. Rejected stale disk receipt on selector, overlapping drawer heading/fixed HUD and result action overlap. Scope status by combat surface, reserve drawer bounds between fixed HUD controls, keep result actions in flow and compact settings on landscape. Added explicit geometry/status checks and settings FPS capture. Fresh exact-head CI and actual frame review required.

- GLOBAL-06 R2 exact-head CI [45991227828](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45991227828) SUCCESS. Reviewed all 32 native frames, both formats/sizes: old receipt absent, drawer clear, results separated. Remaining: initial settings footer partly below internal scroll viewport. R3 places graphics and FPS groups side by side at landscape widths ≥620px, preserves all controls and internal scroll fallback; assert all action and radio buttons fully visible without scroll at 844/667. Separate raid/fallback and physical iPhone evidence remain open. No new art or simulation changes.


### GLOBAL-07 candidate — utilities (lobby explicitly excluded)
GLOBAL-06 merged [#345](https://github.com/mryandexxx-spec/Dgoh-game/pull/345) at f421e953, exact-head CI [45993937862](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/45993937862) SUCCESS. GLOBAL-07 adapts Ix workshop, rates, inventory, rules and profile save/transfer surfaces. A separate scrollport keeps the recycle CTA in view; no change to conversion rates, inventory protection, verified save/transfer, entry routes or lobby. No new art claimed. Both build formats and both landscape sizes: actual native quantity/confirmation cancellation, disabled state, tabs, verified export/import entry and rules scrolling. Candidate only until green exact-head CI and actual frame review. GLOBAL-08/LOBBY is a separate design-first stage by owner request; do not implement lobby or relocate Ix before approval. Final global acceptance, offline and physical iPhone evidence remain open.

- GLOBAL-07 first green exact-head CI [46000368374](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/46000368374), 44 utility frames available across both builds and sizes. Actual frame inspection rejected a collapsed damage rules table and clipped workshop output at compact landscape sizes. R2: pin output beside submit, merge workshop navigation row, use non-collapsing rule grid tracks. Added native geometry/visibility assertions for output and complete table. B618 now verifies original 26 and 33 approved postrelease additions; all original hash checks retained. Fresh CI and frame review required. Lobby untouched.

- GLOBAL-07 R2 exact-head CI [46003923499](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/46003923499) SUCCESS. Real frames confirm output and damage-table repair. Remaining usability defect: first selected basket row is below the initial visible area even for one item. R3 makes basket its own scrollport between compact quote and fixed actions; preserves protection text in stock panel. Native test requires first item and remove action visible, removes it without scroll, then repeats selection/clear. No additional feature or economy changes. Require exact-head green and reviewed frames before merge.

### GLOBAL-REWORK/ROSTER — R5.5 integration candidate
Owner approved R5.5 (issue #319): frame H, separate legend crown, octagonal Other Memory B, hidden filters and direct hero tap. Port exact approved niche/pillar/base and two SVG frame files. Runtime uses existing rosterView/ptRound/ptShards, actual data and existing data-open route. Page 14/12, native filters and sort, local UI preference only. No changes to saves, economy, progression, original portraits or 3D. Current candidate not accepted until exact-head CI and actual frame review at both landscape sizes. Physical Safari remains separate. Earlier GLOBAL-01–07 were technical rollout, not owner artistic acceptance.

### ROSTER R5.6 — owner postrelease correction
Owner accepted the released R5.5 frames and Other Memory seal on physical iPhone, with five required corrections: remove room backdrop, replace pagination with a single native internal scrollport, enlarge collection metrics, display actual unlocked/total independently of filtered results, and remove the decorative Imperial Registry subtitle. R5.6 keeps original niche/frame/legend assets, portrait semantics, fixed resource header and filter dialog. It preserves scroll when returning from detail, resets on filter/sort, and writes no game data. Browser acceptance uses native touch swipe + bottom tap, fixed header/filter geometry, real count/power and locked filter checks in both landscape sizes and builds. Publish only after required green CI; physical reacceptance remains pending. Bump v163 to distinguish release from earlier v162. No lobby or hero-card redesign here.


### GLOBAL-REWORK/CAMPAIGN — R3.1 integration complete / v164
Owner approved R3.1 and explicitly deferred map art improvement (Issue #350). Separate branch integrates exact approved 13 PNGs, existing shop/roster assets, three portals, combined direction/chapter rail, full-width original Babylon canvas, low console and native dossier. Actual camp gating, node IDs, energy costs, loot, battle/sim dispatch and save schemas retained; guaranteed reward amounts extracted from the existing reward formula to avoid random draws during rendering. No changes to camera, meshes, lighting or 3D presets. Requires green exact-head CI and actual game screenshot review (both landscape sizes and build formats), and physical Safari separately. No publication before those gates. Evidence design archive in Library /Dune/GLOBAL-REWORK/CAMPAIGN/Dune-Campaign-R3.1-evidence.zip.

**Релиз v164:** PR #351 merged 10d40709, exact-head CI 46071778090 SUCCESS, main CI 46073340094 SUCCESS, публикация fdc50bce, Pages 46073518603 SUCCESS. Реальные кадры 844/667 обеих сборок приняты ассистентом; физический iPhone ещё не подтверждён. Ранее предложенный следующий HERO-CARD отменён владельцем; см. актуальный реестр выше.


### GLOBAL-REWORK/CONQUEST — R11 integration candidate
Owner approved R11 excluding shared squad selection (Issue #353). Native overview, route map, explicit cache confirmation, unified 35-step reward rail, real chest contents, feats, disks and stamina UI. Retain all original rule data, protected transaction handlers and squad selector. Exact approved sector/chest artwork from R11 plus original game assets. Candidate until exact-head CI and native frame acceptance, physical Safari separately.

### GLOBAL-REWORK/SQUAD — R7.1 owner-approved integration candidate
Owner approved R7.1 (Issue #355). Port accepted real desert 3D squad with shared engine, measured formation, A/B, original roster materials, live game progress and enemy dossier. Preserve existing mode gates, leader/legend limits, scripted Muad'Dib, save/launch code and cost checks. Text-only fallback when WebGL is unavailable; no portraits in the selected formation. Bounded actor ownership and disposal on detach; reduced-motion and low graphics supported. Candidate only until exact-head CI and actual frame review, no physical iPhone claim.

- SQUAD integration R4: failed R3 screenshot and diagnostic prove that the legacy `.sqcard` long-press timer opened Duncan's hero card during a normal native tap under software WebGL. Isolate the new roster from that legacy gesture; separate native info controls for roster and selected heroes (leader dialog), preserve immediate select/remove and existing hero-card back navigation. Verify exact composition and native detail/return for both paths. No save or battle rule changes.

- SQUAD integration R5: R4 CI 46252838308 report proves both real WebGL viewports and all five mode checks passed, no JS errors; fallback no-WebGL removal assertion failed (5 remained instead of 4). Exact event interception not yet proven. R5 uses one ID-based removal function for native mesh and text-label clicks, prevents double bubbling into legacy handler, lays out fallback as a bounded actionable text grid, adds actual hit verification/one touch and exact identity/roster return assertions, captures before/failure evidence. No 3D framing or battle rules changed.

- SQUAD integration R6: R5 run 46253799329 failed at the newly added native fallback hit assertion: elementFromPoint returned `<div class="sptitle">ДЮНА</div>`, proving the startup splash, not squad markup, intercepted the touch. No-WebGL boot can own the save before the splash animation ends. R6 waits for natural splash removal and active writer in both test paths, routes to camp to prevent delayed login calendar interruption, then retains exact hit, native touch, identity removal, roster return and no-WebGL assertions. No production code change; no fake splash dismissal or weakening of tests. Fresh exact-head CI required.
