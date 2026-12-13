# NEXOS EVOLUTION 2.0 — ПОВНИЙ АУДИТ РЕПОЗИТОРІЮ

Цей документ фіксує результати повного технічного, продуктового й архітектурного аудиту поточного репозиторію NEXOS (v1/v2) перед трансформацією у NEXOS Evolution 2.0.

---

## 1. Які функції вже реалізовані та працюють

- **Технологічний стек та інфраструктура**:
  - React 18.3, TypeScript, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), React Router 7 (`createHashRouter` у `src/app/routes.ts`).
  - Firebase Authentication + Cloud Firestore (`src/app/firebase.ts`, `firestore.rules`, `src/app/auth/*`) з контролем доступу за списком дозволених email (`allowed/{email}`) та fallback у `localStorage`-режим (`localBackend()`).
  - Механізм синхронізації (`src/app/data/sync.ts`): `useSyncedState` із 3-стороннім злиттям масивів по `id` (`mergeArrayById`), дебаунс-записом, flush на `visibilitychange`/`pagehide`, а також `useMonthlyTransactions` із помісячним шардуванням (`transactions-YYYY-MM`) і авто-міграцією застарілого масиву `transactions`.
  - PWA-конфігурація (`vite-plugin-pwa`, іконки, оффлайн-готовність).
  - Express + Gemini API бекенд (`server.ts` + `@google/genai`): `/api/health`, `/api/ai/parse`, `/api/ai/receipt`, `/api/ai/note-photo`, `/api/ai/audit`, `/api/ai/strategy`, `/api/ai/planner`, `/api/ai/finance`, `/api/ai/day-summary` з Firebase ID Token автентифікацією та per-user rate limit.
  - 8-мовна локалізація (`uk`, `en`, `pl`, `de`, `fr`, `es`, `ja`, `zh`) у `src/app/i18n/*`.
- **Працюючі доменні сценарії**:
  - Задачі, пріоритети, тривалості, перенесення часу, Pomodoro-таймер і логи (`pomodoroLogs`), повторювані календарні події (`eventMatchesDate`, `isEventCompletedOnDate` у `src/app/utils/domainHelpers.ts`).
  - Фінансовий облік (`src/app/pages/Finance.tsx` + `src/app/utils/fop.ts`): мультивалютні рахунки (UAH, USD, EUR, PLN, GBP), внутрішні перекази без подвійного підрахунку (`isInternalTransfer`), цілі накопичення/подушка/резерв, імпорт виписок, сканування чеків, розрахунок податків та календар дедлайнів ФОП 1–3 груп (покриті тестами у `fop.test.ts`).
  - Експорт повного JSON-бекапу, CSV/Excel/DOCX-звіти (`ExportData.tsx`, `docxExport.ts`) та імпорт бекапу (`importFullBackup` у `AppContext.tsx`).
  - Журнал активності (`History.tsx`), сповіщення (`Notifications.tsx`), командний пошук (`CommandSearchModal.tsx`).

## 2. Які функції реалізовані частково

- **Нотатки (`DayNote` / `day-notes`)**: існують лише як щоденникові нотатки/підсумки дня всередині `Planner.tsx`. Відсутні повноцінна бібліотека знань, категорії/типи нотаток (ідея, дослідження, зустріч, рішення, довідка), теги, обране, архів, форматування/чеклисти/таблиці/посилання та багатокритеріальні контекстні зв'язки з цілями, етапами, задачами й подіями.
- **Inbox (Вхідні завдання)**: немає виділеного простору Inbox — нерозплановані завдання без `date` примусово потрапляють у сьогоднішній список (`Dashboard.tsx` і `Planner.tsx`).
- **Стратегічні цілі (`Strategy.tsx`)**: підтримують етапи (`StrategicStep`), нотатки та зв'язок зі звичками/фінансами (`buildGoalFlowMetrics`), проте не організовані навколо життєвих напрямів (`LifeArea`), не мають фокусу тижня (1–3 активні цілі), поля «бажаний результат» або «наступна конкретна дія», а при створенні завдань нав'язують сьогоднішній дедлайн.
- **ШІ-підключення між GitHub Pages та Render.com (`server.ts`, `nexosAi.ts`)**: розв'язання `FIREBASE_PROJECT_ID` на сервері шукає лише `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID`, `FIREBASE_CONFIG` або файл `firebase-applet-config.json`, але не чистить лапки/пробіли в env і не перевіряє стандартні серверні змінні (`GOOGLE_CLOUD_PROJECT`, `GCLOUD_PROJECT`, `GCP_PROJECT`, витяг із `VITE_FIREBASE_AUTH_DOMAIN`/`VITE_FIREBASE_STORAGE_BUCKET`). Повідомлення про помилку показує хибну підказку «Settings → Secrets» навіть на Render, а клієнт не має передіагностики `/api/health`.
- **Мультивалютна фінансова агрегація в UI (`Finance.tsx`)**: залишки по рахунках (`computeTotalCashUah`) враховують FX-курси, а місячні доходи/витрати та витрати по категоріях у `Finance.tsx` фільтрують лише `(currency || 'UAH') === 'UAH'`.

## 3. Які функції дублюються

- Підсумки дня, нотатки дня та швидке створення задач/звичок частково розкидані між `Dashboard.tsx`, `Planner.tsx` та `AIAssistantModal.tsx`.
- Фінансові зведення та показники цілей дублюються на `Dashboard.tsx`, `Finance.tsx` і `Analytics.tsx`.
- Рекомендації (`recommendations`) і «ризики» (`riskScore`) показуються одночасно на `Dashboard.tsx` і `Analytics.tsx`.
- Перемикач режиму ФОП (`WorkspaceModeSwitch`) і ФОП-підсумки дублюються у `Layout.tsx`, `Dashboard.tsx`, `Planner.tsx`, `Strategy.tsx`, `Finance.tsx` та `Settings.tsx`.

## 4. Які модулі не відповідають новій концепції NEXOS Evolution 2.0

- **`Dashboard.tsx`**: перевантажений з першого дня — показує водночас задачі, фінанси, звички, ризик-скор, рекомендації, графіки та перемикачі ФОП навіть новому користувачу.
- **`Layout.tsx` (навігація)**: жорстко показує всі 5 модулів (`Dashboard`, `Planner`, `Strategy`, `Finance`, `Analytics`) одразу без адаптації до рівня розвитку користувача.
- **`Onboarding.tsx`**: вимагає на старті вводити фінансові дані (`monthlyIncome`, `monthlyExpenseLimit`, `monthlySavingsTarget`), робочі години та обирати складні цілі, замість знайомства з організацією дня (перша задача, перша нотатка, перший план, AI).
- **`Strategy.tsx`**: побудована як абстрактний OKR-конструктор замість зрозумілої системи Життєвих напрямів → Цілей → Етапів/Завдань + Наступна дія + Гнучкі звички.
- **ШІ-персонажі (`AI_STYLES` у `AppContext.tsx`, `server.ts`, `AIAssistantModal.tsx`, `Settings.tsx`)**: 7 ігрових/жартівливих характерів (`Гоп-стоп`, `Агресивний`, `Директорський` тощо) суперечать принципу єдиного спокійного, дорослого, професійного стилю спілкування AI.
- **Святкові ефекти та нефункціональні налаштування (`FestiveOverlay.tsx`, `festiveMode`, `designTheme: 'festive'`, `complexity`, `notificationFrequency`, `recommendationType`, `automationLevel`)**: декоративний сніг/ефекти та перемикачі в `Settings.tsx`, що не керують реальною поведінкою системи.
- **Risk Engine & AI Health Score (`calculateRiskScore()` у `AppContext.tsx`, `healthScore` у `nexosAi.ts`/`Analytics.tsx`/`docxExport.ts`)**: штучні індекси та відсотки успішності/ризику суперечать філософії прозорих сигналів уваги.

## 5. Які бізнес-алгоритми потребують виправлення

1. **Попадання задач без дати в «Сьогодні»** (`Dashboard.tsx`, `Planner.tsx`): `t => !t.date || t.date === todayStr` зливає вхідні (Inbox) із планом на день. Потрібно розділити `createdAt`, `date` (запланована дата), `deadline` і `completedAt`, а задачі без `date` направляти в **Inbox**.
2. **`addTaskForGoal()` у `Strategy.tsx`**: автоматично виставляє `date: toDateStr()` і `deadline: toDateStr()`. Задачі цілі повинні створюватись у беклогу цілі / Inbox без вимушеного дедлайну на сьогодні, із вибором дати за потреби.
3. **`calculateRiskScore()` у `AppContext.tsx`**: рахує `!t.completed && t.priority === 'High'` як «прострочені задачі», оцінює завантаженість дня кількістю задач (`/8`), не враховує графік звичок і змішує різнорідні метрики довільними вагами. Має бути замінений прозорими **Сигналами уваги** (фактично прострочені дедлайни `deadline < todayStr`, перевантаження календаря в хвилинах/годинах, спад регулярності звичок відносно цільового ритму, перевищення бюджетних лімітів).
4. **Оцінка завантаженості в `Planner.tsx`**: `dayTasks.length / 8 * 100` рахує кількість карток замість сумарної тривалості задач та подій у хвилинах відносно денної ємності користувача (`weeklyWorkHours / 5` або 8 год).
5. **`rollHabit()` у `src/app/utils/domainHelpers.ts` та `toggleHabit()` у `AppContext.tsx`**: обнуляє `streak = 0` при одному пропущеному дні та підтримує лише щоденну фіксовану модель. Потрібна гнучка тижнева модель (`daily`, `weekly_target`, `selected_days`, `restDates`) без скидання прогресу через пропущений/вихідний день.
6. **Суперечність `StrategicStep.progress` vs `StrategicStep.done`**: в UI оновлюється лише `done`, тому `progress` може розходитися. Потрібно детерміновано синхронізувати `done` і `progress` та коректно обчислювати прогрес цілі.
7. **Автоматичні зміни AI без погодження**: будь-які пропозиції AI (декомпозиція цілей, планування дня, розбір тексту) мають проходити крок перегляду та підтвердження користувачем перед збереженням, а AI повинен використовувати лише дозволені користувачем категорії даних (`aiPrivacy`).

## 6. Які дані пов'язані між собою

- `Task.goalId` ↔ `StrategicGoal.id` (плюс нове необов'язкове `Task.stepId` ↔ `StrategicStep.id`).
- `SavingsGoal.strategicGoalId` / `strategicStepId` ↔ `StrategicGoal.id` / `StrategicStep.id` (при видаленні цілі обнуляються).
- `Transaction.goalId` ↔ `StrategicGoal.id` (для `buildGoalFlowMetrics` і юніт-економіки проєкту).
- `Transaction.accountId` ↔ `FinanceAccount.id` (розрахунок балансів і контуру `personal`/`fop`).
- `Transaction.category` ↔ `BudgetCategory.name` та `type`.
- `StrategicGoal.linkedHabitIds` ↔ `Habit.id` (плюс нове `StrategicGoal.lifeAreaId` ↔ `LifeArea.id`).
- `KnowledgeNote` (нова бібліотека знань у ключі `'notes'`) ↔ масиви зв'язків (`goalIds`, `stepIds`, `taskIds`, `eventIds`), не порушуючи `DayNote` (`'day-notes'`).
- `UserProfile.completedFopDeadlines` ↔ `generateFopTaxDeadlines()` (ключи дедлайнів у Планері/Фінансах).

## 7. Які зміни можуть вплинути на синхронізацію

- Документи користувача лежать у `users/<uid>/store/<key>`, де `firestore.rules` явно перевіряє дозволені ключі (`profile` до 350KB, small config до 60KB, standard data keys до 900KB).
- **Критично**:
  1. Новий модуль `Notes & Knowledge` повинен зберігатися у новому ключі `'notes'` окремо від `'day-notes'`. Для цього ключ `'notes'` додається до `isStandardDataKey` у `firestore.rules` (без послаблення правил автентифікації чи валідації). Якщо у задеплоєному проєкті Firebase правила ще не оновлено користувачем, клієнт (`sync.ts`) не повинен «падати» — має зберігати нотатки у локальному кеші та показувати зрозуміле повідомлення без втрати даних.
  2. Стан еволюції (`evolution`), життєві напрями (`lifeAreas`) та налаштування приватності AI (`aiPrivacy`) доцільно зберігати всередині документа `profile` (адже ліміт 350KB більш ніж достатній, а `profile` уже дозволений поточними правилами Firestore — синхронізація працюватиме миттєво між пристроями).
  3. `SCHEMA_VERSION = 2` зберігається, а розширення моделей робляться адитивно й ідемпотентно при завантаженні та імпорті бекапів (`exportFullBackup` / `importFullBackup`), без перезапису числових `id`.
  4. `mergeArrayById` у `sync.ts` коректно працює для будь-якого масиву об'єктів з числовим або рядковим `id`, включаючи `notes`.

## 8. Які компоненти можна використати повторно

- Каркас автентифікації та маршрутизації: `AuthContext.tsx`, `AuthGate.tsx`, `firebase.ts`, `sync.ts`.
- Утиліти дат і податків ФОП: `src/app/utils/date.ts`, `src/app/utils/fop.ts`, `src/app/utils/webNotifications.ts`, `src/app/utils/stats.ts` (з розширенням під нові метрики).
- Компонент повторюваних календарних подій (`eventMatchesDate`, `isEventCompletedOnDate`) та форматування валют (`formatMoney`).
- `CommandSearchModal.tsx` (розширити пошуком по Inbox і Notes).
- `ExportData.tsx` та `docxExport.ts` (оновити під нову аналітику без HealthScore/RiskScore + включити `notes` і `evolution` до бекапу).
- UI-примітиви (`src/app/components/ui/*`), `lucide-react`, `recharts`.

## 9. Які сторінки необхідно повністю перебудувати

- **Повністю перебудувати**:
  - `src/app/components/Layout.tsx` (новий мінімалістичний Shell, адаптивна ліва навігація на desktop і мобільна нижня навігація + drawer, індикатор еволюції, контекстний виклик AI, вилучення `FestiveOverlay` і зайвого шуму).
  - `src/app/pages/Onboarding.tsx` (сценарій без фінансів на старті: знайомство → перше завдання → перша нотатка → перший план → AI-демо → пояснення рівня «Організатор»).
  - `src/app/pages/Dashboard.tsx` (чистий адаптивний екран «Сьогодні» для Level 01 та помірне розширення на вищих рівнях з налаштуванням видимості блоків).
  - `src/app/pages/Planner.tsx` (повноцінний Inbox + Day/Week/Month/Calendar, виправлене навантаження за хвилинами, перенесення прострочених задач, без примусового змішування з Inbox та ФОП-шумом).
  - `src/app/pages/Strategy.tsx` (нова сторінка «Цілі»: життєві напрями, 1–3 активні цілі тижня, ієрархія Ціль → Етап → Завдання + Наступна дія, пов'язані нотатки, гнучкі звички).
  - `src/app/pages/Finance.tsx` (поступове розкриття функцій: спочатку основний огляд, рахунки й операції; розширені інструменти на вимогу; повна ізоляція ФОП у добровільне розширення).
  - `src/app/pages/Analytics.tsx` (три рівні аналітики, видалення Risk Score / Health Score, впровадження прозорих сигналів уваги та практичних пояснень).
  - `src/app/pages/Settings.tsx` (очищення мертвих налаштувань і AI-персонажів, контроль доступу AI до даних, керування модулями/ФОП, діагностика сервера).
- **Створити нові сторінки та модулі**:
  - `src/app/pages/Notes.tsx` (`/notes` — універсальна бібліотека знань і контекстних нотаток).
  - `src/app/pages/Evolution.tsx` (`/evolution` — Карта еволюції, 5 етапів, досягнення, модулі, дострокове відкриття, підказки).
  - `src/app/components/AIAssistantModal.tsx` (оновити під єдиний спокійний тон, контекст рівня, контроль приватності, посилання на джерела нотаток, підтвердження перед змінами та діагностику сервера).
