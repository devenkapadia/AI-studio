/** Browser-side calls to the AI endpoints. The browser only ever talks to our own server; it never sees a provider key. */
import type { ApiError, ApiResponse, DirectResult, GenerateBody, SceneBody, SceneResult, StatusResult } from './types';

export class AiRequestError extends Error {
  constructor(
    public code: string,
    message: string,
    public retryable = false,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/ai/${path}`, { ...init, signal, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new AiRequestError('cancelled', 'Cancelled.');
    throw new AiRequestError('network', 'Could not reach the app server. Is it running?', true);
  }
  const text = await res.text();
  let json: ApiResponse<T> | undefined;
  try {
    json = JSON.parse(text) as ApiResponse<T>;
  } catch {
    /* not our API (e.g. a static host that returns index.html) */
  }
  if (!json) {
    throw new AiRequestError('no_server', 'The AI server is not available here. Run the app with `npm run dev` (or `npm run preview`) so it can reach Gemini; a static deploy has no AI endpoint.');
  }
  if (!json.ok) {
    const e: ApiError = json.error;
    throw new AiRequestError(e.code, e.message, e.retryable);
  }
  return json as T;
}

export const aiStatus = (signal?: AbortSignal) => call<StatusResult>('status', { method: 'GET' }, signal);
export const aiGenerate = (body: GenerateBody, signal?: AbortSignal) => call<DirectResult>('generate', { method: 'POST', body: JSON.stringify(body) }, signal);
export const aiScene = (body: SceneBody, signal?: AbortSignal) => call<SceneResult>('scene', { method: 'POST', body: JSON.stringify(body) }, signal);
