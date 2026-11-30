/**
 * Provider abstraction for the AI Script Director.
 *
 * The director only ever talks to this interface, so another backend (Ollama, a different cloud model) is one new file
 * that implements `AiProvider` plus one line in `providers.ts`. Nothing here is Gemini-specific.
 *
 * Runs on the server only. API keys are read from the environment / .env by the provider and never leave this process.
 */
import type { ProviderStatus } from '../../src/lib/ai/types';

export interface GenerateRequest {
  /** standing instructions (the permanent instruction file + the live layout catalog) */
  system: string;
  /** the task */
  user: string;
  /** specific model to use; defaults to the provider's own default */
  model?: string;
  /** ask the model for a JSON-only reply */
  json?: boolean;
  signal?: AbortSignal;
}

export interface GenerateResponse {
  text: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface AiProvider {
  readonly id: string;
  readonly label: string;
  readonly defaultModel: string;
  readonly models: string[];
  configured(): boolean;
  /** shown in the UI when the provider is not configured (never contains a secret) */
  hint(): string | undefined;
  generate(req: GenerateRequest): Promise<GenerateResponse>;
}

/** An error whose message is safe and understandable to show to the user. */
export class ProviderError extends Error {
  constructor(
    public code: string,
    message: string,
    public retryable = false,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export const statusOf = (p: AiProvider): ProviderStatus => ({
  id: p.id,
  label: p.label,
  configured: p.configured(),
  defaultModel: p.defaultModel,
  models: p.models,
  hint: p.configured() ? undefined : p.hint(),
});
