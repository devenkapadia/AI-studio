/**
 * HTTP handlers for /api/ai/*. Framework-free (Node req/res) so the same middleware serves `vite dev` and `vite preview`.
 *   GET  /api/ai/status    which providers exist and whether they are configured (never returns a key)
 *   POST /api/ai/generate  direct a whole script
 *   POST /api/ai/scene     (re)direct one scene
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ApiError, GenerateBody, SceneBody, StatusResult } from '../../src/lib/ai/types';
import { direct, directScene } from './director';
import { defaultProviderId, getProvider, listProviders } from './providers';
import { ProviderError, statusOf } from './provider';

const MAX_BODY = 1_500_000;

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

const fail = (res: ServerResponse, status: number, error: ApiError) => send(res, status, { ok: false, error });

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new ProviderError('too_large', 'The request is too large. Send a shorter script.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new ProviderError('bad_request', 'The request was not valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

/** Never let a secret leave the server, even by accident inside an upstream error message. */
function scrub(message: string): string {
  return message.replace(/AIza[0-9A-Za-z_\-]{20,}/g, '[key hidden]');
}

export async function handleAi(req: IncomingMessage, res: ServerResponse, sub: string): Promise<void> {
  try {
    if (sub === 'status' && req.method === 'GET') {
      const out: StatusResult = { providers: listProviders().map(statusOf), default: defaultProviderId() };
      return send(res, 200, { ok: true, ...out });
    }
    if ((sub === 'generate' || sub === 'scene') && req.method === 'POST') {
      const body = (await readJson(req)) as GenerateBody & SceneBody;
      const provider = getProvider(body.provider);
      if (!provider) return fail(res, 400, { code: 'unknown_provider', message: `Unknown AI provider "${body.provider}".` });
      if (!provider.configured()) return fail(res, 503, { code: 'not_configured', message: `${provider.label} is not configured. ${provider.hint() ?? ''}`.trim() });
      if (sub === 'generate') {
        if (!Array.isArray(body.blocks)) return fail(res, 400, { code: 'bad_request', message: 'Missing "blocks".' });
        return send(res, 200, { ok: true, ...(await direct(body, provider)) });
      }
      if (typeof body.spoken !== 'string') return fail(res, 400, { code: 'bad_request', message: 'Missing "spoken".' });
      body.before ??= [];
      body.after ??= [];
      return send(res, 200, { ok: true, ...(await directScene(body, provider)) });
    }
    return fail(res, 404, { code: 'not_found', message: 'Unknown AI endpoint.' });
  } catch (e) {
    if (e instanceof ProviderError) {
      const status = e.code === 'bad_key' || e.code === 'not_configured' ? 503 : e.code === 'rate_limited' ? 429 : e.code === 'too_large' ? 413 : e.code === 'bad_request' || e.code === 'empty_script' || e.code === 'empty_scene' ? 400 : 502;
      return fail(res, status, { code: e.code, message: scrub(e.message), retryable: e.retryable });
    }
    console.error('[ai] unexpected error:', scrub((e as Error)?.stack ?? String(e)));
    return fail(res, 500, { code: 'internal', message: 'The AI Script Director hit an unexpected error. Please try again.' });
  }
}

/** Connect-style middleware mounted at /api/ai. */
export function aiMiddleware() {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const sub = (req.url ?? '').split('?')[0].replace(/^\/+|\/+$/g, '');
    if (!sub) return next();
    void handleAi(req, res, sub);
  };
}
