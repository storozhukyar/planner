import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI, Type } from '@google/genai';

try {
  process.loadEnvFile?.();
} catch {
  // .env file is optional when secrets are injected via environment variables
}

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';

type AIStyle =
  | 'friendly'
  | 'aggressive'
  | 'instructive'
  | 'analytical'
  | 'conversational'
  | 'gopstop'
  | 'director';

const AI_STYLE_DIRECTIVES: Record<AIStyle, string> = {
  friendly:
    'Стиль спілкування: ДРУЖНІЙ. Пиши тепло, по-доброму, із підтримкою, як надійний друг-партнер, що вірить у користувача.',
  aggressive:
    'Стиль спілкування: АГРЕСИВНИЙ. Пиши максимально жорстко, різко, безжально-чесно й без поблажливості: тисни на результат, висміюй відмазки та вимагай негайної дії, але без нецензурної лайки.',
  instructive:
    'Стиль спілкування: ПОВЧАЛЬНИЙ. Пиши як мудрий наставник і ментор: спокійно пояснюй причинно-наслідкові зв’язки, давай життєві та системні уроки й висновки.',
  analytical:
    'Стиль спілкування: АНАЛІТИЧНИЙ. Пиши максимально сухо, структурно, з опорою на факти, цифри, відсотки, тенденції та логічні зв’язки, без зайвих емоцій.',
  conversational:
    'Стиль спілкування: РОЗМОВНИЙ. Пиши легко, живою сучасною українською мовою, невимушено, як у дружній бесіді за кавою, без канцеляризмів.',
  gopstop:
    'Стиль спілкування: ГОП-СТОП. Пиши у зухвалій вулично-районній манері ("братан", "чувак", "по красоті", "розклад такий", "не тупи", "по понятіях фінансів"), з іронією та вуличним гумором, але конструктивно по справі й без нецензурних матів.',
  director:
    'Стиль спілкування: ДИРЕКТОРСЬКИЙ. Пиши як суворий CEO/топ-менеджер на раді директорів: лаконічно, чітко, наказово, у форматі KPI, пріоритетів, зон відповідальності та контролю виконання.',
};

function getStyleDirective(aiStyle?: string): string {
  const key = (aiStyle && aiStyle in AI_STYLE_DIRECTIVES ? aiStyle : 'friendly') as AIStyle;
  return (
    `${AI_STYLE_DIRECTIVES[key]} ` +
    'Застосовуй цей тон у всіх описових текстових полях відповіді (summary, executiveSummary, advice, tips, reason, content, note, highlights, nextDayFocus, details, action, historicalAnalysis, systemProposals, rationale), але суворо зберігай JSON-схему, назви категорій, реальні факти й числа.'
  );
}

class MissingApiKeyError extends Error {
  statusCode: number;
  constructor(message: string) {
    super(message);
    this.name = 'MissingApiKeyError';
    this.statusCode = 503;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingApiKeyError(
      'Не налаштовано ключ GEMINI_API_KEY. Додайте його в панелі Settings → Secrets (або у локальний .env).'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(rawText: string | undefined): T {
  const text = (rawText ?? '').trim();
  if (!text) {
    throw new Error('Модель повернула порожню відповідь.');
  }
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function handleAiError(res: Response, err: unknown) {
  if (err instanceof MissingApiKeyError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return res.status(403).json({
      error: 'Ключ GEMINI_API_KEY недійсний або не має доступу. Перевірте значення у Settings → Secrets.',
    });
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return res.status(429).json({
      error: 'Перевищено ліміт запитів Gemini API (429). Спробуйте трохи пізніше або перевірте квоту ключа.',
    });
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return res.status(404).json({
      error: `Модель Gemini недоступна: ${msg}`,
    });
  }
  return res.status(500).json({
    error: `Не вдалося отримати відповідь від ШІ: ${msg}`,
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin && (allowedOrigins.length === 0 || allowedOrigins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else if (allowedOrigins.length === 0) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // 1. Парсер природної мови / голосу
  app.post('/api/ai/parse', async (req: Request, res: Response) => {
    try {
      const { text, expenseCats = [], incomeCats = [], todayStr, notesContext = [], aiStyle } = req.body as {
        text?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
        notesContext?: { date: string; title: string; content: string }[];
        aiStyle?: string;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Порожній текст для аналізу.' });
      }

      const ai = getAiClient();
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);
      const notesHint = notesContext.length
        ? ` Останні нотатки користувача для контексту: ${JSON.stringify(notesContext.slice(0, 5))}.`
        : '';

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: text.trim(),
        config: {
          systemInstruction:
            `${getStyleDirective(aiStyle)} ` +
            `Ти — асистент персонального планера NEXOS. Сьогоднішня дата: ${dateRef}. ` +
            `Розбирай вільний текст користувача українською на структуровані сутності: задачі, події календаря, фінансові операції (доходи/витрати), звички, стратегічні цілі (місії) з кроками та особисті нотатки. ` +
            `Доступні категорії витрат: [${expenseCats.join(', ') || 'Без категорії'}]. ` +
            `Доступні категорії доходів: [${incomeCats.join(', ') || 'Інший дохід'}]. ` +
            `Для кожної транзакції: якщо підходить існуюча категорія — вкажи її точно і постав isNewCategory=false; якщо ж жодна існуюча категорія не підходить — вигадай доречну нову коротку назву категорії українською, постав isNewCategory=true, підбери categoryEmoji та запропонуй розумний місячний ліміт у гривнях (suggestedCategoryLimit, для доходу 0). ` +
            `Якщо у тексті згадано кілька товарів чи позицій покупки — розпиши їх детально у items[]. Валюту вказуй UAH, USD, EUR, PLN або GBP (за замовчуванням UAH). ` +
            `Якщо дата не вказана явно — став ${dateRef}. Повертай лише релевантні елементи, порожні масиви залишай [].${notesHint}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: 'Коротке українське резюме того, що розпізнано' },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'Дата у форматі YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'Час у форматі HH:MM або порожній рядок' },
                    duration: { type: Type.INTEGER, description: 'Тривалість у хвилинах (15..240)' },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'priority', 'desc'],
                },
              },
              events: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'Початок HH:MM' },
                    endTime: { type: Type.STRING, description: 'Кінець HH:MM або порожній рядок' },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'date', 'time', 'description', 'color'],
                },
              },
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    amount: { type: Type.NUMBER, description: 'Позитивна сума' },
                    currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
                    type: { type: Type.STRING, enum: ['income', 'expense'] },
                    category: { type: Type.STRING },
                    isNewCategory: { type: Type.BOOLEAN },
                    categoryEmoji: { type: Type.STRING },
                    suggestedCategoryLimit: { type: Type.NUMBER },
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                    items: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          price: { type: Type.NUMBER },
                          qty: { type: Type.NUMBER },
                        },
                        required: ['name', 'price'],
                      },
                    },
                  },
                  required: ['title', 'amount', 'currency', 'type', 'category', 'isNewCategory', 'date'],
                },
              },
              habits: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    icon: { type: Type.STRING, description: 'Один відповідний emoji' },
                  },
                  required: ['name', 'icon'],
                },
              },
              goals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING, description: 'Місяць у форматі YYYY-MM або порожній рядок' },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING, description: 'YYYY-MM-DD або порожній рядок' },
                          comment: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                  },
                  required: ['title', 'deadline', 'steps'],
                },
              },
              notes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    date: { type: Type.STRING },
                  },
                  required: ['title', 'content', 'date'],
                },
              },
            },
            required: ['summary', 'tasks', 'events', 'transactions', 'habits', 'goals', 'notes'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 2. Сканер чеків по фото (деталізований + пропозиція нової категорії)
  app.post('/api/ai/receipt', async (req: Request, res: Response) => {
    try {
      const { base64Data, mimeType, expenseCats = [], todayStr, aiStyle } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        todayStr?: string;
        aiStyle?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: 'Не передано зображення чеку.' });
      }

      const ai = getAiClient();
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Проаналізуй фото чеку, квитанції або списку товарів. Сьогоднішня дата: ${dateRef}. ` +
        `Витягни назву магазину, дату (YYYY-MM-DD, якщо не читається — ${dateRef}), валюту (UAH, USD, EUR, PLN або GBP — за замовчуванням UAH), підсумкову суму та УСІ окремі товари/позиції з кількістю та ціною в items[]. ` +
        `Зістав із наявними категоріями витрат: [${expenseCats.join(', ') || 'Без категорії'}]. ` +
        `Якщо жодна існуюча категорія не підходить — ОБОВ'ЯЗКОВО запропонуй нову влучну категорію українською, постав isNewCategory=true, підбери categoryEmoji та орієнтовний місячний ліміт (suggestedCategoryLimit). Якщо підходить існуюча — вкажи її точно і isNewCategory=false. ` +
        `Відповідай українською мовою.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction: getStyleDirective(aiStyle),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING, description: 'Назва магазину, кавʼярні чи сервісу' },
              title: { type: Type.STRING, description: 'Коротка зрозуміла назва витрати українською' },
              totalAmount: { type: Type.NUMBER, description: 'Загальна сума до сплати числом' },
              currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
              date: { type: Type.STRING, description: 'Дата чека YYYY-MM-DD (якщо не видно — сьогоднішня)' },
              category: { type: Type.STRING, description: 'Назва категорії (існуючої або запропонованої нової)' },
              isNewCategory: { type: Type.BOOLEAN, description: 'true якщо потрібної категорії не було в списку' },
              categoryEmoji: { type: Type.STRING, description: 'Емодзі для нової категорії' },
              suggestedCategoryLimit: { type: Type.NUMBER, description: 'Рекомендований місячний ліміт у гривнях' },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    price: { type: Type.NUMBER },
                  },
                  required: ['name', 'price'],
                },
              },
              note: { type: Type.STRING, description: 'Короткий коментар щодо розпізнавання' },
            },
            required: ['merchant', 'title', 'totalAmount', 'currency', 'date', 'category', 'isNewCategory', 'items', 'note'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 3. Сканер особистих нотаток із блокнота / записника по фото
  app.post('/api/ai/note-photo', async (req: Request, res: Response) => {
    try {
      const { base64Data, mimeType, expenseCats = [], incomeCats = [], todayStr, aiStyle } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
        aiStyle?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: 'Не передано фото нотатки.' });
      }

      const ai = getAiClient();
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Ти — асистент персонального планера NEXOS. На фото зображена особиста нотатка з блокнота, щоденника, аркуша або дошки. Сьогоднішня дата: ${dateRef}. ` +
        `1) Охайно розшифруй весь рукописний або друкований текст у transcribedText та придумай короткий заголовок noteTitle українською. ` +
        `2) Витягни зі змісту конкретні дії, якщо вони там є: задачі (tasks), події календаря (events), фінансові витрати/доходи (transactions), звички (habits) та цілі (goals). ` +
        `Для фінансових операцій зіставляй із категоріями витрат [${expenseCats.join(', ')}] та доходів [${incomeCats.join(', ')}]; якщо підходящої категорії немає — запропонуй нову і постав isNewCategory=true. ` +
        `Повертай порожні масиви [], якщо в нотатці немає відповідних пунктів.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction: getStyleDirective(aiStyle),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              noteTitle: { type: Type.STRING },
              transcribedText: { type: Type.STRING },
              date: { type: Type.STRING, description: 'Дата з нотатки YYYY-MM-DD або сьогоднішня' },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'priority', 'desc'],
                },
              },
              events: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'date', 'time', 'description', 'color'],
                },
              },
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    amount: { type: Type.NUMBER },
                    currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
                    type: { type: Type.STRING, enum: ['income', 'expense'] },
                    category: { type: Type.STRING },
                    isNewCategory: { type: Type.BOOLEAN },
                    categoryEmoji: { type: Type.STRING },
                    suggestedCategoryLimit: { type: Type.NUMBER },
                    date: { type: Type.STRING },
                  },
                  required: ['title', 'amount', 'currency', 'type', 'category', 'isNewCategory', 'date'],
                },
              },
              habits: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    icon: { type: Type.STRING },
                  },
                  required: ['name', 'icon'],
                },
              },
              goals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING },
                          comment: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                  },
                  required: ['title', 'deadline', 'steps'],
                },
              },
            },
            required: ['summary', 'noteTitle', 'transcribedText', 'date', 'tasks', 'events', 'transactions', 'habits', 'goals'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 4. Повний ШІ-аудит та аналітика системи (з урахуванням нотаток і Pomodoro)
  app.post('/api/ai/audit', async (req: Request, res: Response) => {
    try {
      const { summary, aiStyle } = req.body as { summary?: unknown; aiStyle?: string };
      if (!summary) {
        return res.status(400).json({ error: 'Не передано знімок системи для аудиту.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: JSON.stringify(summary),
        config: {
          systemInstruction:
            `${getStyleDirective(aiStyle)} ` +
            'Ти — старший аналітик персональної ефективності та фінансів у системі NEXOS. ' +
            'Проаналізуй реальні метрики користувача, зокрема порівняння з минулим періодом (historicalComparison), нотатки результатів дня, нотатки з блокнота, сесії Pomodoro, рахунки в різних валютах та стратегічні цілі. ' +
            'Надай: (1) індекс та резюме стану, (2) критичні точки, (3) оптимізацію бюджету, (4) покращення планування, (5) 7-денний план дій, (6) глибоку аналітику минулого періоду (historicalAnalysis — що змінилось у доходах, витратах, звичках і задачах порівняно з минулим місяцем/тижнем), (7) конкретні пропозиції покращення системи (systemProposals), (8) стратегічні напрямки розвитку з порадами та кроками (strategicDirections). ' +
            'Спирайся виключно на передані дані, не вигадуй неіснуючих цифр. Уся відповідь українською мовою.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              healthScore: { type: Type.INTEGER, description: 'Загальний індекс ефективності системи від 0 до 100' },
              executiveSummary: { type: Type.STRING, description: 'Змістовний підсумок стану системи українською (3-4 речення)' },
              criticalPoints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    area: { type: Type.STRING, enum: ['finance', 'tasks', 'habits', 'strategy'] },
                    severity: { type: Type.STRING, enum: ['critical', 'warning', 'info'] },
                    details: { type: Type.STRING },
                    action: { type: Type.STRING },
                  },
                  required: ['title', 'area', 'severity', 'details', 'action'],
                },
              },
              budgetOptimizations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    currentSpent: { type: Type.NUMBER },
                    currentLimit: { type: Type.NUMBER },
                    recommendedLimit: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                    potentialMonthlySaving: { type: Type.NUMBER },
                  },
                  required: ['category', 'currentSpent', 'currentLimit', 'recommendedLimit', 'reason', 'potentialMonthlySaving'],
                },
              },
              planningImprovements: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    area: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                    expectedImpact: { type: Type.STRING },
                  },
                  required: ['area', 'issue', 'suggestion', 'expectedImpact'],
                },
              },
              actionPlan7Days: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              historicalAnalysis: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-5 висновків про динаміку порівняно з минулим періодом (фінанси, звички, задачі)',
              },
              systemProposals: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-5 практичних пропозицій щодо перебудови процесів, категорій чи звичок',
              },
              strategicDirections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    horizon: { type: Type.STRING, description: 'Наприклад: 1 місяць, Квартал, Пів року' },
                    rationale: { type: Type.STRING },
                    actions: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['title', 'horizon', 'rationale', 'actions'],
                },
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                    type: { type: Type.STRING, enum: ['productivity', 'finance', 'health', 'strategy'] },
                    actionPath: { type: Type.STRING, enum: ['/', '/planner', '/finance', '/strategy', '/analytics'] },
                  },
                  required: ['title', 'description', 'priority', 'type', 'actionPath'],
                },
              },
            },
            required: [
              'healthScore',
              'executiveSummary',
              'criticalPoints',
              'budgetOptimizations',
              'planningImprovements',
              'actionPlan7Days',
              'historicalAnalysis',
              'systemProposals',
              'strategicDirections',
              'recommendations',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text);
      return res.json({
        ...parsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 5. Стратегія через ШІ: підходи, плани кроків/задач та автоприв'язка до звичок і фінансів
  app.post('/api/ai/strategy', async (req: Request, res: Response) => {
    try {
      const { goalTitle, deadline, vision, existingSteps = [], existingHabits = [], notesContext = [], todayStr, aiStyle } = req.body as {
        goalTitle?: string;
        deadline?: string;
        vision?: string;
        existingSteps?: string[];
        existingHabits?: string[];
        notesContext?: { date: string; title: string; content: string }[];
        todayStr?: string;
        aiStyle?: string;
      };

      if (!goalTitle) {
        return res.status(400).json({ error: 'Не вказано назву цілі.' });
      }

      const ai = getAiClient();
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Сьогодні: ${dateRef}. Стратегічна ціль (місія): "${goalTitle}". ` +
        `Дедлайн цілі: ${deadline || 'не задано'}. Бачення користувача: "${vision || 'не задано'}". ` +
        `Існуючі кроки: [${existingSteps.join('; ') || 'немає'}]. ` +
        `Існуючі звички користувача: [${existingHabits.join(', ') || 'немає'}]. ` +
        `Останні нотатки/підсумки дня: ${notesContext.length ? JSON.stringify(notesContext.slice(0, 4)) : 'немає'}. ` +
        `Запропонуй 3 різні стратегічні підходи досягнення цієї цілі (наприклад: Інтенсивний спринт, Збалансований ритм, Поступовий/ресурсний), у кожному: назву підходу, коротке пояснення (summary), темп (pace), 3-4 чітких кроки (не дублюй існуючі), 3-4 конкретні першочергові задачі для планера, 1 підтримуючу звичку (suggestedHabit) і за потреби 1 фінансову ціль/резерв для автоприв'язки (suggestedFinanceGoal, target у грн, якщо ціль має бюджетну складову — інакше target=0). ` +
        `Також заповни поля steps і tasks на верхньому рівні (для найкращого рекомендованого підходу). Усе українською.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: getStyleDirective(aiStyle),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              advice: { type: Type.STRING, description: 'Коротка стратегічна порада щодо вибору підходу' },
              approaches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    pace: { type: Type.STRING, enum: ['intensive', 'balanced', 'steady'] },
                    summary: { type: Type.STRING },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING, description: 'YYYY-MM-DD' },
                          comment: { type: Type.STRING },
                        },
                        required: ['title', 'deadline', 'comment'],
                      },
                    },
                    tasks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          date: { type: Type.STRING, description: 'YYYY-MM-DD' },
                          time: { type: Type.STRING, description: 'HH:MM' },
                          duration: { type: Type.INTEGER },
                          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                          desc: { type: Type.STRING },
                        },
                        required: ['title', 'date', 'time', 'duration', 'priority', 'desc'],
                      },
                    },
                    suggestedHabit: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        icon: { type: Type.STRING },
                      },
                      required: ['name', 'icon'],
                    },
                    suggestedFinanceGoal: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        target: { type: Type.NUMBER },
                        kind: { type: Type.STRING, enum: ['piggybank', 'reserve', 'cushion'] },
                        icon: { type: Type.STRING },
                      },
                      required: ['title', 'target', 'kind', 'icon'],
                    },
                  },
                  required: ['name', 'pace', 'summary', 'steps', 'tasks'],
                },
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                    comment: { type: Type.STRING },
                  },
                  required: ['title', 'deadline', 'comment'],
                },
              },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'Час HH:MM' },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'time', 'duration', 'priority', 'desc'],
                },
              },
            },
            required: ['advice', 'approaches', 'steps', 'tasks'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 6. Оптимізація розкладу дня в Планері (враховує нотатки та підсумки попередніх днів)
  app.post('/api/ai/planner', async (req: Request, res: Response) => {
    try {
      const { dateStr, payload, aiStyle } = req.body as {
        dateStr?: string;
        payload?: unknown;
        aiStyle?: string;
      };

      if (!dateStr || !payload) {
        return res.status(400).json({ error: 'Не передано дані планера.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents:
          `Проаналізуй розклад на дату ${dateStr} з урахуванням активних цілей і останніх нотаток/підсумків дня користувача. Знайди ризики перевантаження, вільні вікна і запропонуй конкретні поради, задачі та фокус-блоки подій українською:\n` +
          JSON.stringify(payload),
        config: {
          systemInstruction: getStyleDirective(aiStyle),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              advice: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    time: { type: Type.STRING },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'time', 'duration', 'priority', 'desc'],
                },
              },
              suggestedEvents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    time: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'time', 'endTime', 'description', 'color'],
                },
              },
            },
            required: ['summary', 'advice', 'suggestedTasks', 'suggestedEvents'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 7. Оптимізація бюджету та витрат у Фінансах
  app.post('/api/ai/finance', async (req: Request, res: Response) => {
    try {
      const { params, aiStyle } = req.body as { params?: unknown; aiStyle?: string };
      if (!params) {
        return res.status(400).json({ error: 'Не передано фінансові дані.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents:
          `Проаналізуй фінанси користувача (включно з картками, готівкою, валютами та категоріями). Запропонуй покращення щодо планування витрат, резервів і точні оновлені місячні ліміти для категорій витрат (використовуй точні categoryId із вхідних даних). Відповідай українською:\n` +
          JSON.stringify(params),
        config: {
          systemInstruction: getStyleDirective(aiStyle),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              tips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              limitSuggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    categoryId: { type: Type.INTEGER },
                    categoryName: { type: Type.STRING },
                    currentLimit: { type: Type.NUMBER },
                    recommendedLimit: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ['categoryId', 'categoryName', 'currentLimit', 'recommendedLimit', 'reason'],
                },
              },
            },
            required: ['summary', 'tips', 'limitSuggestions'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 8. Автоматичні нотатки та підсумки результатів дня через ШІ
  app.post('/api/ai/day-summary', async (req: Request, res: Response) => {
    try {
      const { dateStr, daySnapshot, aiStyle } = req.body as {
        dateStr?: string;
        daySnapshot?: unknown;
        aiStyle?: string;
      };

      if (!dateStr || !daySnapshot) {
        return res.status(400).json({ error: 'Не передано дані дня для підсумку.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents:
          `Підбий підсумок результатів дня за дату ${dateStr} на основі реальних даних користувача (задачі, фокус-сесії Pomodoro, звички, витрати/доходи, події та нотатки). Не вигадуй неіснуючих фактів. Сформулюй змістовну та практичну нотатку результатів дня українською:\n` +
          JSON.stringify(daySnapshot),
        config: {
          systemInstruction: getStyleDirective(aiStyle),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Заголовок підсумку дня' },
              mood: { type: Type.STRING, description: 'Один відповідний emoji та 1-2 слова настрою/результату' },
              content: { type: Type.STRING, description: 'Цілісний підсумок дня (3-5 речень)' },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-5 ключових результатів або спостережень дня',
              },
              nextDayFocus: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 пріоритетні кроки на наступний день',
              },
            },
            required: ['title', 'mood', 'content', 'highlights', 'nextDayFocus'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Not found' });
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send('Build not found');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXOS server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
