'use strict';

/**
 * Optional Claude-powered picks. Used only when an Anthropic API key is set
 * (Settings → Preferences → AI, or ANTHROPIC_API_KEY). Without a key, or if a
 * call fails, callers fall back to the local vibe matcher.
 */

const Anthropic = require('@anthropic-ai/sdk');
const { betaZodOutputFormat } = require('@anthropic-ai/sdk/helpers/beta/zod');
const { z } = require('zod');

const MODEL = 'claude-opus-5-5';

let keyProvider = () => process.env.ANTHROPIC_API_KEY || '';
let client = null;
let clientKey = '';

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

const enabled = () => /^sk-ant-/.test(apiKey());

function getClient() {
  const key = apiKey();
  if (!client || clientKey !== key) {
    client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 45000 });
    clientKey = key;
  }
  return client;
}

const Picks = z.object({
  titles: z.array(z.object({
    title: z.string(),
    year: z.number().int(),
    type: z.enum(['movie', 'tv']),
    why: z.string()
  }))
});

const SYSTEM = 'You are the recommendation engine inside a movie and TV app. Suggest real, released titles that exist on TMDB. ' +
  'Match tone, themes and feel, not just genre. Use the exact original English title and release year. Keep each "why" under 12 words.';

async function ask(prompt) {
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: betaZodOutputFormat(Picks) },
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }]
  });
  if (response.stop_reason === 'refusal' || !response.parsed_output) throw new Error('No picks returned');
  return response.parsed_output.titles;
}

/** Titles with the same vibe as a seed. Resolves to [{ title, year, type, why }]. */
function similar(seed, count = 16) {
  return ask(`Recommend ${count} ${seed.type === 'tv' ? 'TV shows' : 'movies'} with the same vibe as "${seed.title}" (${seed.year || 'unknown year'}).
Overview: ${seed.overview || 'n/a'}
Genres: ${(seed.genres || []).join(', ') || 'n/a'}
Keywords: ${(seed.keywords || []).slice(0, 20).join(', ') || 'n/a'}
Do not include titles from the same franchise or series.`);
}

/** Titles for a free-text request such as "a cozy 90s mystery". */
function search(request, count = 18) {
  return ask(`A viewer typed: "${String(request).slice(0, 300)}"
Suggest ${count} titles that fit what they are looking for. Mix well-known and lesser-known picks. Use "tv" for series.`);
}

/** Every film in the seed's franchise, in release order. */
function franchise(seed) {
  return ask(`List every theatrical film in the same franchise or series as the movie "${seed.title}" (${seed.year || ''}), including the movie itself, in release order.
Include sequels, prequels, reboots and spin-offs that share the franchise. If it is a standalone film, return only that film.`);
}

module.exports = { enabled, setKeyProvider, similar, search, franchise, MODEL };
