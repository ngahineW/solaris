import type { LLMProvider, Message, CompletionOptions, Reply } from './types';

/**
 * Mock provider for tests and local dev without a real LLM.
 * Returns deterministic Tirea-voice replies so we can test the full
 * companion-reply pipeline without burning API credits.
 */
export class MockProvider implements LLMProvider {
  readonly name = 'mock' as const;

  async complete(messages: Message[], _options: CompletionOptions = {}): Promise<Reply> {
    const last = messages[messages.length - 1];
    const text = `A few things stood out — ${
      last?.content?.slice(0, 80) ?? 'what you wrote'
    }. What's underneath that, do you think?`;
    return {
      text,
      usage: { inputTokens: 0, outputTokens: 0 },
      stopReason: 'end_turn',
      provider: 'mock',
    };
  }
}
