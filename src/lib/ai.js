const { HttpError } = require('./errors');
const {
  isPlainObject,
  requireObjectBody,
  requiredString,
  requiredEnum,
} = require('./validation');

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const WORKING_FLASH_MODEL = 'gemini-3.5-flash';
const BASELINE_FLASH_MODEL = 'gemini-2.5-flash';
const DEFAULT_MODEL_TIMEOUT_MS = 45000;

const FRIENDLY_FALLBACK_MESSAGE =
  "I'm sorry, the CaterPro Assistant is temporarily unavailable. Please try again in a moment.";

const BASE_SYSTEM_INSTRUCTION = `You are CaterPro Assistant, a helpful catering assistant for CaterPro.
Help customers choose catering packages and answer questions about bookings, payments, and CaterPro services.
Use only the package facts provided below. Never invent package names, prices, availability, or menu items.
If information is missing, say so and suggest browsing the packages page. Keep answers concise and friendly.
Reviews FAQ: After an event is completed and the full amount is paid, the customer can leave a 1-5 star rating and comment via Dashboard > My Bookings > booking details. Only completed and paid bookings can be reviewed, with only one review per booking.`;

function buildModelFallbackList(env = process.env) {
  const models = [];
  const add = (value) => {
    if (typeof value !== 'string') {
      return;
    }

    const model = value.trim();

    if (model && !models.includes(model)) {
      models.push(model);
    }
  };

  add(env.GEMINI_MODEL);
  add(WORKING_FLASH_MODEL);
  add(BASELINE_FLASH_MODEL);

  return models;
}

function validateChatInput(body) {
  requireObjectBody(body);

  const message = requiredString(body.message, 'message', { min: 1, max: 2000 });
  let history = [];

  if (body.history !== undefined) {
    if (!Array.isArray(body.history)) {
      throw new HttpError(400, 'history must be an array');
    }

    if (body.history.length > 20) {
      throw new HttpError(400, 'history must contain at most 20 messages');
    }

    history = body.history.map((item, index) => {
      const field = `history[${index}]`;

      if (!isPlainObject(item)) {
        throw new HttpError(400, `${field} must be an object`);
      }

      return {
        role: requiredEnum(item.role, `${field}.role`, ['user', 'assistant']),
        content: requiredString(item.content ?? item.text, `${field}.content`, {
          min: 1,
          max: 4000,
        }),
      };
    });
  }

  return { message, history };
}

function buildContents(history, message) {
  return [
    ...(history || []).map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];
}

function formatPackageContext(packages) {
  if (!Array.isArray(packages) || packages.length === 0) {
    return 'No catering packages are currently listed as available.';
  }

  const lines = packages.map((pkg, index) => {
    const menuItems = Array.isArray(pkg.menuItems)
      ? pkg.menuItems
          .map((item) => item?.name)
          .filter(Boolean)
          .slice(0, 8)
          .join(', ')
      : '';
    const description = String(pkg.description || '').slice(0, 180);

    return [
      `${index + 1}. ${pkg.name}`,
      `category: ${pkg.category}`,
      `BDT ${pkg.pricePerPerson} per person`,
      `minimum guests: ${pkg.minGuests}`,
      pkg.featured === true ? 'featured' : null,
      description ? `description: ${description}` : null,
      menuItems ? `menu: ${menuItems}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
  });

  return `Available packages:\n${lines.join('\n')}`;
}

function buildSystemInstruction(packageContext = '') {
  return `${BASE_SYSTEM_INSTRUCTION}\n\n${packageContext}`.trim();
}

function extractReplyText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;

  if (!Array.isArray(parts)) {
    return '';
  }

  return parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();
}

async function callGeminiModel({
  model,
  apiKey,
  contents,
  systemPrompt,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_MODEL_TIMEOUT_MS,
}) {
  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1024,
        },
      }),
      signal: controller.signal,
    });

    const raw = await response.text();
    let data = null;

    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const error = new Error(
        data?.error?.message || `Gemini request failed with status ${response.status}`,
      );
      error.status = response.status;
      throw error;
    }

    const reply = extractReplyText(data);

    if (!reply) {
      throw new Error('Gemini returned an empty response');
    }

    return reply;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWithFallback({
  apiKey,
  contents,
  systemPrompt = '',
  models = buildModelFallbackList(),
  fetchImpl = fetch,
  timeoutMs = DEFAULT_MODEL_TIMEOUT_MS,
  logger = console,
} = {}) {
  if (typeof apiKey !== 'string' || apiKey.trim() === '') {
    return { reply: FRIENDLY_FALLBACK_MESSAGE, model: null };
  }

  for (const model of models) {
    try {
      const reply = await callGeminiModel({
        model,
        apiKey: apiKey.trim(),
        contents,
        systemPrompt,
        fetchImpl,
        timeoutMs,
      });

      return { reply, model };
    } catch (error) {
      logger.warn?.(
        `Gemini model ${model} failed (${error.status || error.name || 'error'}): ${error.message}`,
      );
    }
  }

  return { reply: FRIENDLY_FALLBACK_MESSAGE, model: null };
}

module.exports = {
  WORKING_FLASH_MODEL,
  BASELINE_FLASH_MODEL,
  DEFAULT_MODEL_TIMEOUT_MS,
  FRIENDLY_FALLBACK_MESSAGE,
  buildModelFallbackList,
  validateChatInput,
  buildContents,
  formatPackageContext,
  buildSystemInstruction,
  callGeminiModel,
  generateWithFallback,
};
