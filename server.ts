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
      const { text, expenseCats = [], incomeCats = [], todayStr } = req.body as {
        text?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Порожній текст для аналізу.' });
      }

      const ai = getAiClient();
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: text.trim(),
        config: {
          systemInstruction:
            `Ти — асистент персонального планера NEXOS. Сьогоднішня дата: ${dateRef}. ` +
            `Розбирай вільний текст користувача українською на структуровані сутності: задачі, події календаря, фінансові операції (доходи/витрати), звички та стратегічні цілі (місії) з кроками. ` +
            `Доступні категорії витрат: [${expenseCats.join(', ') || 'Без категорії'}]. ` +
            `Доступні категорії доходів: [${incomeCats.join(', ') || 'Інший дохід'}]. ` +
            `Для кожної транзакції обирай найближчу категорію зі списку, якщо підходить. Якщо дата не вказана явно — став ${dateRef}. Повертай лише релевантні елементи, порожні масиви залишай [].`,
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
                    amount: { type: Type.NUMBER, description: 'Позитивна сума у гривнях' },
                    type: { type: Type.STRING, enum: ['income', 'expense'] },
                    category: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                  },
                  required: ['title', 'amount', 'type', 'category', 'date'],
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
            },
            required: ['summary', 'tasks', 'events', 'transactions', 'habits', 'goals'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 2. Сканер чеків по фото
  app.post('/api/ai/receipt', async (req: Request, res: Response) => {
    try {
      const { base64Data, mimeType, expenseCats = [], todayStr } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        todayStr?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: 'Не передано зображення чеку.' });
      }

      const ai = getAiClient();
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Проаналізуй фото чеку або квитанції. Сьогоднішня дата: ${dateRef}. ` +
        `Витягни назву магазину, дату (у форматі YYYY-MM-DD, якщо не читається — постав ${dateRef}), підсумкову суму, основні позиції та обери одну найкращу категорію витрат із цього списку: [${expenseCats.join(', ') || 'Без категорії'}]. ` +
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
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING, description: 'Назва магазину, кавʼярні чи сервісу' },
              title: { type: Type.STRING, description: 'Коротка зрозуміла назва витрати українською' },
              totalAmount: { type: Type.NUMBER, description: 'Загальна сума до сплати числом' },
              date: { type: Type.STRING, description: 'Дата чека YYYY-MM-DD (якщо не видно — сьогоднішня)' },
              category: { type: Type.STRING, description: 'Найкраща категорія витрат зі списку' },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    price: { type: Type.NUMBER },
                  },
                  required: ['name', 'price'],
                },
              },
              note: { type: Type.STRING, description: 'Короткий коментар щодо впевненості розпізнавання' },
            },
            required: ['merchant', 'title', 'totalAmount', 'date', 'category', 'items', 'note'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 3. Повний ШІ-аудит та аналітика системи
  app.post('/api/ai/audit', async (req: Request, res: Response) => {
    try {
      const { summary } = req.body as { summary?: unknown };
      if (!summary) {
        return res.status(400).json({ error: 'Не передано знімок системи для аудиту.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: JSON.stringify(summary),
        config: {
          systemInstruction:
            'Ти — старший аналітик персональної ефективності та фінансів у системі NEXOS. ' +
            'Проаналізуй реальні метрики користувача та вияви: критичні точки, перевитрати, прогалини у плануванні, ризики вигорання або застій у стратегічних цілях. ' +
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

  // 4. Декомпозиція стратегічної цілі (місії)
  app.post('/api/ai/strategy', async (req: Request, res: Response) => {
    try {
      const { goalTitle, deadline, vision, existingSteps = [], todayStr } = req.body as {
        goalTitle?: string;
        deadline?: string;
        vision?: string;
        existingSteps?: string[];
        todayStr?: string;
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
        `Запропонуй 3-5 чітких нових кроків (не дублюй існуючі) і 3-5 першочергових конкретних завдань для планера, щоб зрушити ціль з місця. Усе українською.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              advice: { type: Type.STRING, description: 'Коротка стратегічна порада щодо досягнення цієї цілі' },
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
            required: ['advice', 'steps', 'tasks'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text));
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  // 5. Оптимізація розкладу дня в Планері
  app.post('/api/ai/planner', async (req: Request, res: Response) => {
    try {
      const { dateStr, payload } = req.body as {
        dateStr?: string;
        payload?: unknown;
      };

      if (!dateStr || !payload) {
        return res.status(400).json({ error: 'Не передано дані планера.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents:
          `Проаналізуй розклад на дату ${dateStr}. Знайди ризики перевантаження, вільні вікна і запропонуй конкретні поради, задачі та фокус-блоки подій українською:\n` +
          JSON.stringify(payload),
        config: {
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

  // 6. Оптимізація бюджету та витрат у Фінансах
  app.post('/api/ai/finance', async (req: Request, res: Response) => {
    try {
      const { params } = req.body as { params?: unknown };
      if (!params) {
        return res.status(400).json({ error: 'Не передано фінансові дані.' });
      }

      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents:
          `Проаналізуй фінанси користувача у гривнях (₴). Запропонуй покращення щодо планування витрат, резервів і точні оновлені місячні ліміти для категорій витрат (використовуй точні categoryId із вхідних даних). Відповідай українською:\n` +
          JSON.stringify(params),
        config: {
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
