/**
 * Google Gemini provider (REST, no SDK). The key is read on the server from GEMINI_API_KEY or GOOGLE_API_KEY
 * (environment, .env.local or .env) and is sent only in the x-goog-api-key header of server-to-Google requests.
 */
import { secret } from './env';
import { ProviderError, type AiProvider, type GenerateRequest, type GenerateResponse } from './provider';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const KEY_NAMES = ['GEMINI_API_KEY', 'GOOGLE_API_KEY'];

/** Tried in order when the chosen model is unavailable or rate-limited. */
const MODELS = ['gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface GeminiPart {
  text?: string;
  thought?: boolean;
}
interface GeminiReply {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { message?: string; status?: string };
}

export class GeminiProvider implements AiProvider {
  readonly id = 'gemini';
  readonly label = 'Google Gemini';
  readonly models = MODELS;
  get defaultModel() {
    return secret('GEMINI_MODEL') ?? MODELS[0];
  }

  configured() {
    return !!secret(...KEY_NAMES);
  }
  hint() {
    return 'Set GEMINI_API_KEY (or GOOGLE_API_KEY) in the server environment or in a .env file in the project folder, then restart the dev server. The key is only ever read by the server.';
  }

  async generate(req: GenerateRequest): Promise<GenerateResponse> {
    const key = secret(...KEY_NAMES);
    if (!key) throw new ProviderError('not_configured', 'Gemini is not configured. ' + this.hint());

    const first = req.model || this.defaultModel;
    const order = [first, ...MODELS.filter((m) => m !== first)];
    let last: ProviderError | undefined;
    for (const model of order) {
      try {
        return await this.callWithRetry(key, model, req);
      } catch (e) {
        if (!(e instanceof ProviderError)) throw e;
        last = e;
        // only fall back to another model when this one is gone or exhausted; auth/bad-request errors would repeat
        if (!['model_unavailable', 'rate_limited', 'overloaded', 'timeout'].includes(e.code)) throw e;
      }
    }
    throw last ?? new ProviderError('unknown', 'Gemini did not answer.');
  }

  private async callWithRetry(key: string, model: string, req: GenerateRequest): Promise<GenerateResponse> {
    const delays = [0, 1500, 4000];
    let last: ProviderError | undefined;
    for (const wait of delays) {
      if (wait) await sleep(wait);
      try {
        return await this.call(key, model, req);
      } catch (e) {
        if (!(e instanceof ProviderError) || !e.retryable) throw e;
        last = e;
      }
    }
    throw last!;
  }

  private async call(key: string, model: string, req: GenerateRequest): Promise<GenerateResponse> {
    const body = {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: 'user', parts: [{ text: req.user }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 16384,
        ...(req.json ? { responseMimeType: 'application/json' } : {}),
      },
    };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 120_000);
    req.signal?.addEventListener('abort', () => ctl.abort());
    let res: Response;
    try {
      res = await fetch(`${BASE}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new ProviderError('timeout', `Gemini (${model}) took too long to answer.`, true);
      throw new ProviderError('network', 'Could not reach the Gemini API. Check your internet connection.', true);
    } finally {
      clearTimeout(timer);
    }

    const raw = await res.text();
    let json: GeminiReply = {};
    try {
      json = JSON.parse(raw) as GeminiReply;
    } catch {
      /* non-JSON error page */
    }

    if (!res.ok) {
      const msg = json.error?.message ?? raw.slice(0, 200);
      if (res.status === 400 && /API key/i.test(msg)) throw new ProviderError('bad_key', 'Gemini rejected the API key. Check the key configured on the server.');
      if (res.status === 401 || res.status === 403) throw new ProviderError('bad_key', 'Gemini rejected the API key or this key may not use that model. Check the key configured on the server.');
      if (res.status === 404) throw new ProviderError('model_unavailable', `Model "${model}" is not available for this API key.`);
      if (res.status === 429) throw new ProviderError('rate_limited', `Gemini rate limit or quota reached for ${model}.`, true);
      if (res.status >= 500) throw new ProviderError('overloaded', `Gemini (${model}) is overloaded right now (${res.status}).`, true);
      throw new ProviderError('bad_request', `Gemini refused the request: ${msg}`);
    }

    if (json.promptFeedback?.blockReason) throw new ProviderError('blocked', `Gemini blocked this request (${json.promptFeedback.blockReason}). Try rewording the script or instructions.`);
    const cand = json.candidates?.[0];
    // thought parts are reasoning, not the answer; only concatenate real text parts
    const text = (cand?.content?.parts ?? []).filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
    if (!text.trim()) throw new ProviderError('empty', 'Gemini returned an empty answer.', true);
    if (cand?.finishReason === 'MAX_TOKENS') throw new ProviderError('truncated', 'Gemini ran out of space before finishing. Try a shorter script or split it in two.');
    return { text, model, inputTokens: json.usageMetadata?.promptTokenCount, outputTokens: json.usageMetadata?.candidatesTokenCount };
  }
}
