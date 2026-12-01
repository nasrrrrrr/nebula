'use strict';

/**
 * Optional Groq-powered picks (fast open models). Used when a Groq API key is
 * set in Settings → AI (or GROQ_API_KEY). The key stays in the user's local
 * Nebula settings; it is never part of the app or its source.
 *
 * Same interface as claude.js: similar / search / franchise resolve to
 * [{ title, year, type, why }].
 */

const API_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Preferred models, best first. Groq retires models over time, so Nebula asks
// which ones this key can use and picks from those.
const MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
let available = null;
let availableKey = '';

async function models() {
  const key = apiKey();
  if (available && availableKey === key) return available;
  try {
    const response = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10000)
    });
    if (response.status === 401) throw new Error('Groq rejected the API key');
    const ids = new Set(((await response.json()).data || []).map((m) => m.id));
    const usable = MODELS.filter((m) => ids.has(m));
    // A model we don't know yet still beats nothing.
    const extra = [...ids].filter((id) => /gpt-oss-120b|qwen|llama-3|kimi/i.test(id) && !/guard|safeguard|whisper|tts/i.test(id));
    available = usable.length ? usable : extra.slice(0, 2);
  } catch (error) {
    if (/rejected/.test(error.message)) throw error;
    available = MODELS.slice(0, 2);
  }
  availableKey = key;
  return available;
}

let keyProvider = () => process.env.GROQ_API_KEY || '';

function setKeyProvider(fn) {
  keyProvider = fn;
}

function apiKey() {
  try {
    return String(keyProvider() || '').trim();
  } catch {
    return '';
  }
}

const enabled = () => /^gsk_[A-Za-z0-9]{20,}$/.test(apiKey());

const SYSTEM = 'You are the recommendation engine inside a movie and TV app. Suggest real, released titles that exist on TMDB. ' +
  'Match tone, themes and feel, not just genre. Use the exact original English title and release year. Keep each "why" under 12 words. ' +
  'Answer with JSON only, shaped like {"titles":[{"title":"...","year":1999,"type":"movie","why":"..."}]}. type is "movie" or "tv".';

function parseTitles(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data.titles;
  if (!Array.isArray(list)) throw new Error('No titles in the answer');
  return list
    .filter((x) => x && typeof x.title === 'string' && x.title.trim())
    .map((x) => ({
      title: x.title.trim().slice(0, 200),
      year: Number.isInteger(Number(x.year)) ? Number(x.year) : 0,
      type: x.type === 'tv' ? 'tv' : 'movie',
      why: String(x.why || '').slice(0, 120)
    }));
}

async function ask(prompt) {
  let lastError = null;
  for (const model of await models()) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey()}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 8000,
          // Reasoning models think less, answer sooner.
          ...(/gpt-oss|qwen3/.test(model) ? { reasoning_effort: /qwen/.test(model) ? 'none' : 'low' } : {}),
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }]
        }),
        signal: AbortSignal.timeout(30000)
      });
      if (response.status === 401) throw new Error('Groq rejected the API key');
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(`Groq answered ${response.status}${detail.error?.message ? `: ${detail.error.message.slice(0, 160)}` : ''}`);
      }
      const body = await response.json();
      const titles = parseTitles(body.choices?.[0]?.message?.content || '');
      if (titles.length) return titles;
      throw new Error('No picks returned');
    } catch (error) {
      lastError = error;
      if (/rejected the API key/.test(error.message)) break;
    }
  }
  throw lastError || new Error('Groq is unavailable');
}

function similar(seed, count = 16) {
  return ask(`Recommend ${count} ${seed.type === 'tv' ? 'TV shows' : 'movies'} with the same vibe as "${seed.title}" (${seed.year || 'unknown year'}).
Overview: ${seed.overview || 'n/a'}
Genres: ${(seed.genres || []).join(', ') || 'n/a'}
Keywords: ${(seed.keywords || []).slice(0, 20).join(', ') || 'n/a'}
Do not include titles from the same franchise or series.`);
}

function search(request, count = 18) {
  return ask(`A viewer typed: "${String(request).slice(0, 300)}"
Suggest ${count} titles that fit what they are looking for. Mix well-known and lesser-known picks. Use "tv" for series.`);
}

function franchise(seed) {
  return ask(`List every theatrical film in the same franchise or series as the movie "${seed.title}" (${seed.year || ''}), including the movie itself, in release order.
Include sequels, prequels, reboots and spin-offs that share the franchise. If it is a standalone film, return only that film.`);
}

module.exports = { enabled, setKeyProvider, similar, search, franchise, parseTitles, MODELS };
