import { useNavigate } from 'react-router';
import { format } from 'date-fns';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Eye,
  EyeOff,
  Lightbulb,
  Lock,
  Power,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHero } from '../components/PageHero';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  ACHIEVEMENT_IDS,
  EVOLUTION_STAGE_ORDER,
  MODULE_DEFINITIONS,
  STAGE_DEFINITIONS,
  getStageIndex,
  isModuleEnabled,
  isModuleNeedingData,
  isModuleUnlocked,
  type EvolutionModuleId,
} from '../utils/evolution';

const ACHIEVEMENT_LABELS: Record<string, { uk: string; en: string; descUk: string; descEn: string }> = {
  ach_first_day_structured: {
    uk: 'Перший структурований день',
    en: 'First structured day',
    descUk: 'Сплановано першу задачу на конкретну дату',
    descEn: 'Planned your first task onto a concrete date',
  },
  ach_inbox_clarity: {
    uk: 'Системне планування',
    en: 'Steady planning',
    descUk: 'План на кілька днів або 3+ завершені задачі',
    descEn: 'Planned across multiple days or completed 3+ tasks',
  },
  ach_knowledge_seed: {
    uk: 'Перша опора знань',
    en: 'Knowledge seed',
    descUk: 'Створено першу структуровану нотатку',
    descEn: 'Created your first structured knowledge note',
  },
  ach_weekly_reflection: {
    uk: 'Тижнева рефлексія',
    en: 'Weekly reflection',
    descUk: 'Проведено підсумок тижня',
    descEn: 'Recorded a weekly review',
  },
  ach_strategic_direction: {
    uk: 'Стратегічний фокус',
    en: 'Strategic direction',
    descUk: 'Поєднано ціль із конкретними задачами',
    descEn: 'Connected a strategic goal with concrete tasks',
  },
  ach_habit_consistency: {
    uk: 'Стійкий ритм звичок',
    en: 'Steady habit rhythm',
    descUk: '5+ виконаних відміток за гнучкими звичками',
    descEn: '5+ check-ins across flexible habits',
  },
  ach_resource_clarity: {
    uk: 'Ясність ресурсів',
    en: 'Resource clarity',
    descUk: 'Налаштовано бюджет чи фінансовий резерв із транзакціями',
    descEn: 'Logged transactions alongside a budget limit or reserve',
  },
  ach_multi_area_system: {
    uk: 'Цілісна система життя',
    en: 'Multi-area system',
    descUk: 'Задіяно 3+ сфери життя та контекстні зв’язки нотаток',
    descEn: 'Active across 3+ life areas with linked notes',
  },
};

const HINT_LABELS: Record<string, { uk: string; en: string }> = {
  hint_today_inbox: { uk: 'Сьогодні vs Вхідні (Inbox)', en: 'Today vs Inbox hint' },
  hint_planner_capacity: { uk: 'Індикатор завантаження дня', en: 'Daily capacity indicator hint' },
  hint_notes_links: { uk: 'Зв’язки нотаток у системі', en: 'Note context linking hint' },
  hint_strategy_weekly_focus: { uk: 'Фокус 1–3 цілей на тиждень', en: 'Weekly 1–3 goals focus hint' },
  hint_finance_personal_first: { uk: 'Особисті фінанси та бюджет', en: 'Personal finances & budget' },
};

export function Evolution() {
  const {
    evolution,
    activateEvolutionModule,
    toggleEvolutionModule,
    toggleModuleNavVisibility,
    reopenHint,
  } = useAppContext();
  const { t, language, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';

  const currentStageDef = STAGE_DEFINITIONS[evolution.currentStage];
  const currentStageIdx = getStageIndex(evolution.currentStage);
  const completedInCurrent = currentStageDef.milestonesToAdvance.filter(m =>
    evolution.completedMilestones.includes(m)
  ).length;
  const totalInCurrent = currentStageDef.milestonesToAdvance.length;

  const handleEarlyActivate = (moduleId: EvolutionModuleId) => {
    activateEvolutionModule(moduleId);
    toast.success(
      isUk
        ? `Модуль «${t(`evo.mod.${moduleId}`)}» активовано`
        : `${t(`evo.mod.${moduleId}`)} activated`
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      <PageHero
        backButton={{ label: isUk ? 'Назад' : 'Back', onClick: () => navigate(-1) }}
        icon={<Compass className="h-4.5 w-4.5" />}
        iconClassName="bg-violet-500/12 text-violet-600 dark:text-violet-400"
        title={t('nav.evolution')}
        subtitle={
          isUk
            ? 'Поступовий розвиток вашої системи: від ясності дня до цілісної архітектури життя'
            : 'Progressive system growth: from daily clarity to holistic life architecture'
        }
        badge={
          <span className="inline-flex items-center gap-1 rounded-lg bg-violet-500/12 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300 font-mono tabular-nums">
            {t('evo.levelShort', { num: currentStageDef.levelNumber })} / 0{EVOLUTION_STAGE_ORDER.length}
          </span>
        }
      />

      {/* Hero Stage Card */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-5 py-4 border-b border-border">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400 font-mono tabular-nums">
              {t('evo.levelShort', { num: currentStageDef.levelNumber })} · {EVOLUTION_STAGE_ORDER.length} {isUk ? 'рівнів' : 'stages'}
            </p>
            <h2 className="text-lg font-semibold text-foreground">
              {t(`evo.stage.${evolution.currentStage}.title`)}
            </h2>
            <p className="text-sm text-muted-foreground max-w-2xl">
              {t(`evo.stage.${evolution.currentStage}.subtitle`)}
            </p>
          </div>

          {totalInCurrent > 0 && (
            <div className="text-left sm:text-right shrink-0 rounded-xl border border-border bg-muted/40 px-4 py-2.5">
              <p className="text-2xl font-bold text-foreground font-mono tabular-nums leading-none">
                {completedInCurrent}/{totalInCurrent}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                {isUk ? 'віх до наступного рівня' : 'milestones to next level'}
              </p>
            </div>
          )}
        </div>

        {/* Milestones for advancing */}
        <div className="p-5">
          {totalInCurrent > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {isUk ? 'Що відкриває наступний етап' : 'Next stage milestones'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentStageDef.milestonesToAdvance.map(mId => {
                  const done = evolution.completedMilestones.includes(mId);
                  return (
                    <div
                      key={mId}
                      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                        done
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-foreground'
                          : 'border-border bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                      )}
                      <span>{t(`evo.milestone.${mId}`)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              {isUk
                ? 'Ви досягли повного рівня архітектури системи. Усі модулі доступні для гнучкого налаштування.'
                : 'You have reached the full architecture level. All modules are open to tailor to your workflow.'}
            </p>
          )}
        </div>
      </section>

      {/* 5-Stage Evolution Map */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400 shrink-0">
            <Compass className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            {isUk ? '5 етапів розвитку системи' : '5 stages of system growth'}
          </h2>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {EVOLUTION_STAGE_ORDER.map((stageId, idx) => {
            const def = STAGE_DEFINITIONS[stageId];
            const isPast = idx < currentStageIdx;
            const isCurrent = idx === currentStageIdx;
            const hist = evolution.stageHistory.find(h => h.stage === stageId);
            return (
              <div
                key={stageId}
                className={`rounded-2xl border p-4 space-y-2 transition-colors ${
                  isCurrent
                    ? 'border-violet-500/50 bg-violet-500/8 shadow-xs'
                    : isPast
                    ? 'border-emerald-500/25 bg-card shadow-xs'
                    : 'border-border/70 bg-muted/35 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-muted-foreground font-mono tabular-nums">
                    {t('evo.levelShort', { num: def.levelNumber })}
                  </span>
                  {isPast ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : isCurrent ? (
                    <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                      {isUk ? 'Зараз' : 'Current'}
                    </span>
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {t(`evo.stage.${stageId}.title`)}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t(`evo.stage.${stageId}.subtitle`)}
                </p>
                {hist && (
                  <p className="text-[11px] text-muted-foreground font-mono tabular-nums pt-1">
                    {format(new Date(hist.unlockedAt), 'd MMM yyyy', { locale: dateLocale })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Modules Grid */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">
            {isUk ? 'Модулі системи' : 'System modules'}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isUk
              ? 'Кожен модуль можна активувати достроково, вимкнути або приховати з навігації без втрати даних.'
              : 'Activate modules early, toggle them on/off, or hide them from navigation without losing data.'}
          </p>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {MODULE_DEFINITIONS.map(mod => {
            const unlocked = isModuleUnlocked(evolution, mod.id);
            const enabled = isModuleEnabled(evolution, mod.id);
            const hiddenInNav = evolution.hiddenInNavModules.includes(mod.id);
            const needsData = isModuleNeedingData(evolution, mod.id);
            const stageNum = STAGE_DEFINITIONS[mod.stage].levelNumber;

            return (
              <div
                key={mod.id}
                className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {t(`evo.mod.${mod.id}`)}
                    </h3>
                    <span className="text-[11px] text-muted-foreground font-mono tabular-nums shrink-0">
                      {t('evo.levelShort', { num: stageNum })}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {mod.coreRequired
                      ? isUk
                        ? 'Базовий модуль · завжди активний'
                        : 'Core module · always active'
                      : !unlocked
                      ? isUk
                        ? `Відкривається на рівні ${stageNum} або достроково`
                        : `Unlocks at Level ${stageNum} or early`
                      : enabled
                      ? needsData
                        ? isUk
                          ? 'Активовано · очікує перших даних'
                          : 'Enabled · awaiting first entry'
                        : isUk
                        ? 'Активовано та використовується'
                        : 'Enabled and active'
                      : isUk
                      ? 'Призупинено (дані збережені)'
                      : 'Paused (data preserved)'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border text-xs">
                  {!unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleEarlyActivate(mod.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3 py-1.5 font-medium transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Активувати достроково' : 'Activate early'}</span>
                    </button>
                  ) : mod.coreRequired ? (
                    <button
                      type="button"
                      onClick={() => navigate(mod.routePath)}
                      className="inline-flex items-center gap-1 font-medium text-primary-ink hover:underline"
                    >
                      <span>{isUk ? 'Відкрити' : 'Open'}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleEvolutionModule(mod.id, !enabled)}
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium transition-colors ${
                            enabled
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                              : 'border border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{enabled ? (isUk ? 'Увімкнено' : 'Enabled') : (isUk ? 'Увімкнути' : 'Enable')}</span>
                        </button>

                        {enabled && mod.id !== 'basic_review' && mod.id !== 'advanced_analytics' && mod.id !== 'life_architecture' && mod.id !== 'habits' && (
                          <button
                            type="button"
                            onClick={() => toggleModuleNavVisibility(mod.id, !hiddenInNav)}
                            title={hiddenInNav ? (isUk ? 'Показати в меню' : 'Show in menu') : (isUk ? 'Сховати з меню' : 'Hide from menu')}
                            className="inline-flex items-center gap-1 rounded-xl border border-border px-2 py-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                          >
                            {hiddenInNav ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            <span>{hiddenInNav ? (isUk ? 'Приховано' : 'Hidden') : (isUk ? 'У меню' : 'In nav')}</span>
                          </button>
                        )}
                      </div>

                      {enabled && (
                        <button
                          type="button"
                          onClick={() => navigate(mod.routePath)}
                          className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <span>{isUk ? 'Перейти' : 'Open'}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Adult Non-Gamified Achievements */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500 dark:text-amber-400" />
            <span>{isUk ? 'Досягнення та віхи' : 'Achievements & milestones'}</span>
          </h2>
          <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
            {evolution.achievements.length}/{ACHIEVEMENT_IDS.length}
          </span>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ACHIEVEMENT_IDS.map(achId => {
            const unlocked = evolution.achievements.find(a => a.id === achId);
            const info = ACHIEVEMENT_LABELS[achId];
            return (
              <div
                key={achId}
                className={`rounded-2xl border p-4 space-y-1.5 ${
                  unlocked
                    ? 'border-emerald-500/25 bg-card shadow-xs'
                    : 'border-border/70 bg-muted/35 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">
                    {isUk ? info.uk : info.en}
                  </p>
                  {unlocked ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isUk ? info.descUk : info.descEn}
                </p>
                {unlocked && (
                  <p className="text-[11px] text-emerald-600/85 dark:text-emerald-400/85 font-mono tabular-nums pt-0.5">
                    {format(new Date(unlocked.unlockedAt), 'd MMM yyyy', { locale: dateLocale })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Dismissed Hints Recovery */}
      {evolution.dismissedHints.length > 0 && (
        <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-border text-sm font-semibold text-foreground">
            <Lightbulb className="h-4 w-4 text-amber-500 dark:text-amber-400" />
            <span>{isUk ? 'Приховані підказки' : 'Dismissed hints'}</span>
          </div>
          <div className="divide-y divide-border/80">
            {evolution.dismissedHints.map(hId => {
              const label = HINT_LABELS[hId];
              return (
                <div key={hId} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <span className="text-foreground">
                    {label ? (isUk ? label.uk : label.en) : hId}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      reopenHint(hId);
                      toast.success(isUk ? 'Підказку повернено' : 'Hint restored');
                    }}
                    className="font-medium text-primary-ink hover:underline shrink-0"
                  >
                    {isUk ? 'Показати знову' : 'Show again'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
