/**
 * Provider registry. To add Ollama later: create server/ai/ollama.ts exporting a class that implements `AiProvider`
 * (generate() calls the local /api/chat endpoint) and add one line to PROVIDERS. Nothing else changes.
 */
import { GeminiProvider } from './gemini';
import type { AiProvider } from './provider';

const PROVIDERS: AiProvider[] = [new GeminiProvider()];

export const listProviders = () => PROVIDERS;
export const defaultProviderId = () => PROVIDERS[0].id;
export const getProvider = (id?: string) => PROVIDERS.find((p) => p.id === (id || defaultProviderId()));
