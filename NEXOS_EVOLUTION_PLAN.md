# NEXOS EVOLUTION 2.0 — ПЛАН ТРАНСФОРМАЦІЇ ТА АРХІТЕКТУРИ

## 1. Нова інформаційна архітектура

Продуктова обіцянка: **«Почни з організації свого дня. Поступово побудуй систему управління власним життям.»**  
Ключовий принцип: **«Простота на початку. Глибина з часом.»**

### П'ять етапів еволюції
1. **Level 01 — Організатор (`organizer`)**: Dashboard «Сьогодні», Планувальник (Inbox, День, Тиждень, Місяць, Календарні події, Дедлайни, Тривалості, Пріоритети, Pomodoro за бажанням), Нотатки та бібліотека знань, Базовий AI-помічник, Базовий тижневий огляд.
2. **Level 02 — Стратег (`strategist`)**: Модуль «Цілі» (Життєві напрями, Стратегічні цілі, Етапи, Наступна дія, 1–3 активні цілі тижня, зв'язок із задачами й нотатками, AI-декомпозиція з підтвердженням), Гнучка система звичок, Розширене тижневе планування.
3. **Level 03 — Управитель ресурсів (`resource_manager`)**: Модуль «Фінанси» з прогресивним розкриттям (баланси, доходи/витрати, рахунки, мультивалютність; за потреби — бюджети, фінансова подушка, накопичення, перекази, імпорт виписок, чеки). Добровільне розширення «Підприємництво (ФОП)» приховане, доки користувач сам його не увімкне.
4. **Level 04 — Аналітик (`analyst`)**: Розширена аналітика (динаміка задач, прогрес цілей, регулярність звичок, часові витрати, завантаженість, фінансові результати та порівняння періодів, прозорі Сигнали уваги з поясненнями).
5. **Level 05 — Архітектор життя (`life_architect`)**: Комплексна аналітика (міжсферні взаємозв'язки між напрямами, пріоритетами, часом та ресурсами; пошук по особистій базі знань із посиланнями на джерела; виявлення незавершених ідей і цілей; довгострокові сценарії розвитку).

---

## 2. Адаптивна навігація (Desktop та Mobile)

- **Desktop**: Ліва мінімалістична панель навігації (`240px`) + чистий контекстний заголовок сторінки.
  - Рівень 1: `Сьогодні` (`/`), `План` (`/planner`), `Нотатки` (`/notes`), `Огляд` (`/analytics`).
  - Рівень 2 (+ якщо модуль увімкнено і не приховано): `Цілі` (`/strategy`).
  - Рівень 3 (+ якщо модуль увімкнено і не приховано): `Фінанси` (`/finance`).
  - Постійні компактні точки доступу: Карта еволюції (`/evolution` із назвою поточного рівня), Швидке додавання / Пошук (`⌘K`), Контекстний AI-помічник, Налаштування (`/settings`).
- **Mobile**: Справжня мобільна ергономіка (без стискання desktop-таблиць):
  - Компактна нижня навігація (4–5 пунктів під доступні модулі + «Ще / Меню» у bottom-sheet для додаткових розділів, AI та Еволюції).
  - Сенсорні цілі $\ge 44\text{px}$, горизонтальні смуги вибору днів у Планері, bottom-sheet форми.

---

## 3. Модель системи еволюції (`src/app/utils/evolution.ts`)

```typescript
export type EvolutionStage =
  | 'organizer'
  | 'strategist'
  | 'resource_manager'
  | 'analyst'
  | 'life_architect';

export type EvolutionModuleId =
  | 'today'
  | 'planner'
  | 'notes'
  | 'basic_review'
  | 'goals'
  | 'habits'
  | 'finance'
  | 'advanced_analytics'
  | 'life_architecture';

export interface UserEvolution {
  currentStage: EvolutionStage;
  unlockedModules: EvolutionModuleId[];    // Відкриті системою або достроково
  enabledModules: EvolutionModuleId[];     // Активовані користувачем (доступні в роботі)
  hiddenInNavModules: EvolutionModuleId[]; // Приховані користувачем з меню навігації
  needsDataModules: EvolutionModuleId[];   // Модулі, які очікують наповнення даними
  completedMilestones: string[];           // Освоєні кроки системи
  achievements: { id: string; unlockedAt: string }[]; // Стримані дорослі відзнаки
  dismissedHints: string[];                // Закриті навчальні підказки (можна відкрити знову)
  stageHistory: { stage: EvolutionStage; unlockedAt: string }[];
}
```

- **Переходи між рівнями** оцінюються за освоєнням реальних дій (напр. для Level 02: створені/заплановані завдання, нотатка, планування щонайменше кількох днів/тижневий огляд).
- **Жодних штрафів і скидань прогресу**: перерва користувача не анулює досягнення чи етап.
- **Дострокове відкриття**: на сторінці `/evolution` користувач може у будь-який момент вручну активувати будь-який наступний модуль без примусу проходити етапи.

---

## 4. Оновлення моделей даних і безпечна міграція (`SCHEMA_VERSION = 2`)

Усі зміни є **зворотно сумісними та ідемпотентними**, зберігаючи старі документи, числові `id` та зв'язки:

1. **`Task`** (ключ `'tasks'`):
   - Додаються опціональні поля: `createdAt?: string`, `stepId?: number`, `status?: 'inbox' | 'planned' | 'done'`.
   - Існуючі задачі без `date` залишаються у `tasks` і потрапляють у новий **Inbox**, не засмічуючи «Сьогодні».
   - Задачі цілі (`addTaskForGoal`) більше не отримують примусово `date = today` та `deadline = today`.
2. **`Habit`** (ключ `'habits'`):
   - Додаються опціональні поля: `scheduleType?: 'daily' | 'weekly_target' | 'selected_days'`, `weeklyTarget?: number`, `daysOfWeek?: number[]`, `restDates?: string[]`, `linkedGoalId?: number`.
   - `rollHabit()` більше не обнуляє `streak` після пропущеного дня; серія та тижнева норма обчислюються гнучко з `completedDates` та `restDates`.
3. **`StrategicGoal` & `StrategicStep`** (ключ `'strategic-goals'`):
   - Для цілі додаються опціональні: `lifeAreaId?: string`, `desiredResult?: string`, `nextAction?: string`, `status?: 'active' | 'paused' | 'completed' | 'archived'`, `isWeeklyActive?: boolean`.
   - Для етапу синхронізуються `done` і `progress` (`done === true` ⇔ `progress === 100`).
4. **`KnowledgeNote`** (новий ключ `'notes'`, **окремо від `'day-notes'`**):
   - `id`, `title`, `content`, `category` (`quick | work | idea | research | meeting | decision | reference`), `tags`, `isFavorite`, `isArchived`, `links` (`goalIds`, `stepIds`, `taskIds`, `eventIds`), `checklistItems`, `externalLinks`, `createdAt`, `updatedAt`.
   - Історичні `dayNotes` (`'day-notes'`) зберігаються повністю недоторканими. У `firestore.rules` додається ключ `'notes'` до `isStandardDataKey` без послаблення жодних перевірок безпеки.
5. **`UserProfile`** (ключ `'profile'`):
   - Адитивні поля: `evolution?: UserEvolution`, `lifeAreas?: LifeArea[]`, `aiPrivacy?: AiPrivacySettings`, `dashboardPrefs?: DashboardDisplayPrefs`.
   - Розміщення в `profile` гарантує синхронізацію між пристроями одразу без порушення існуючих лімітів Firestore.
   - `fopConfig.enabled` за замовчуванням `false`; для існуючих користувачів із ФОП-рахунками чи транзакціями режим ФОП автоматично зберігається як доступне розширення без втрати даних.
6. **AI & Діагностика сервера (`server.ts`, `nexosAi.ts`)**:
   - Прибираємо 7 жартівливих AI-персонажів — єдиний спокійний, професійний стиль.
   - Санітизація env-змінних, розширене серверне автовизначення `FIREBASE_PROJECT_ID` (`FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID`, `GOOGLE_CLOUD_PROJECT`, `GCLOUD_PROJECT`, `GCP_PROJECT`, `FIREBASE_CONFIG`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_STORAGE_BUCKET`, `firebase-applet-config.json`).
   - `/api/health` із безпечним діагностичним статусом (без розкриття секретів) + передіагностика на клієнті (`checkAiServerHealth`) і локалізований `AiErrorCallout`.
   - Обов'язкове підтвердження користувачем перед створенням/зміною задач, цілей чи подій через AI та посилання на джерела при роботі з нотатками.

---

## 5. План фаз реалізації

- **Phase 1 (Foundation)**: `server.ts`, `nexosAi.ts`, `firestore.rules`, `src/app/utils/evolution.ts`, `src/app/utils/signals.ts`, оновлення `domainHelpers.ts`, `stats.ts`, `AppContext.tsx`, `sync.ts`, `docxExport.ts`, `AiErrorCallout.tsx`, оновлення та додавання unit-тестів.
- **Phase 2 (Core Experience)**: нова мінімалістична дизайн-система (`theme.css`, `App.tsx` без `FestiveOverlay`), адаптивний `Layout.tsx`, новий `Onboarding.tsx`, новий `Dashboard.tsx`, перебудований `Planner.tsx` з Inbox, новий модуль `Notes.tsx` (`/notes`).
- **Phase 3 (Strategic System)**: перебудова `Strategy.tsx` під Життєві напрями, активні цілі тижня (1–3), Next Action, без примусових дедлайнів та з гнучкими звичками.
- **Phase 4 (Evolution Engine UI)**: сторінка `/evolution` (`Evolution.tsx`) з картою рівнів, досягненнями, керуванням модулями, достроковим відкриттям і бібліотекою навчальних підказок (`EvolutionHint.tsx`).
- **Phase 5 (Resource Management)**: оновлення `Finance.tsx` (прогресивне розкриття фінансів, мультивалютна точність, повна ізоляція ФОП у добровільне розширення).
- **Phase 6 (Intelligence & Analytics & Settings)**: 3-рівнева `Analytics.tsx` (без Health Score / Risk Score; з Сигналами уваги), оновлений контекстний `AIAssistantModal.tsx` із контролем приватності та підтвердженнями, очищений `Settings.tsx`, синхронізація всіх 8 мовних словників (`src/app/i18n/*`).
- **Phase 7 (Design Polish, Verification & Report)**: комплексна перевірка Desktop/Mobile UX, `bun run lint`, `bun run test`, `bun run build`, фінальний звіт `NEXOS_EVOLUTION_REPORT.md`.
