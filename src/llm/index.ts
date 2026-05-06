export type { LLMProvider, Message, CompletionOptions, Reply, Role } from './types';
export { AnthropicDirectProvider } from './anthropic';
export { BedrockProvider, type BedrockProviderOptions } from './bedrock';
export { MockProvider } from './mock';
export {
  COMPANION_REPLY_SYSTEM,
  DISTILLATION_SYSTEM,
  REMEMBER_SYSTEM,
  buildCompanionReplyMessages,
  buildDistillationMessages,
  type CompanionReplyContext,
  type DistillationContext,
} from './prompts';

import type { LLMProvider } from './types';
import { AnthropicDirectProvider } from './anthropic';
import { BedrockProvider } from './bedrock';
import { MockProvider } from './mock';

/**
 * Factory: pick a provider based on environment.
 *
 * - VITE_LLM_PROVIDER=mock      → MockProvider (default in tests)
 * - VITE_LLM_PROVIDER=anthropic → AnthropicDirectProvider (dev with API key)
 * - VITE_LLM_PROVIDER=bedrock   → BedrockProvider (server-side, prod)
 */
export function createProvider(env: Record<string, string | undefined>): LLMProvider {
  const which = env.VITE_LLM_PROVIDER ?? env.LLM_PROVIDER ?? 'mock';
  switch (which) {
    case 'anthropic': {
      const key = env.VITE_ANTHROPIC_API_KEY ?? env.ANTHROPIC_API_KEY ?? '';
      return new AnthropicDirectProvider(key);
    }
    case 'bedrock':
      return new BedrockProvider({
        region: env.AWS_REGION ?? 'us-east-1',
        awsAccessKey: env.AWS_ACCESS_KEY_ID,
        awsSecretKey: env.AWS_SECRET_ACCESS_KEY,
        awsSessionToken: env.AWS_SESSION_TOKEN,
      });
    case 'mock':
    default:
      return new MockProvider();
  }
}
