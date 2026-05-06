import Anthropic from '@anthropic-ai/sdk';
import type { LLMProvider, Message, CompletionOptions, Reply } from './types';

/**
 * Direct Anthropic API provider — used in development and as a fallback
 * when Bedrock isn't configured. Production uses the BedrockProvider.
 */

const MODEL_MAP: Record<NonNullable<CompletionOptions['model']>, string> = {
  'claude-sonnet': 'claude-sonnet-4-6',
  'claude-opus': 'claude-opus-4-7',
  'claude-haiku': 'claude-haiku-4-5-20251001',
};

export class AnthropicDirectProvider implements LLMProvider {
  readonly name = 'anthropic' as const;
  private client: Anthropic;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error('AnthropicDirectProvider requires an API key');
    this.client = new Anthropic({ apiKey });
  }

  async complete(messages: Message[], options: CompletionOptions = {}): Promise<Reply> {
    const model = MODEL_MAP[options.model ?? 'claude-sonnet'];
    const resp = await this.client.messages.create({
      model,
      system: options.system,
      max_tokens: options.maxTokens ?? 1024,
      temperature: options.temperature ?? 0.7,
      stop_sequences: options.stopSequences,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const text = resp.content
      .filter((c): c is Anthropic.TextBlock => c.type === 'text')
      .map((c) => c.text)
      .join('');

    return {
      text,
      usage: resp.usage
        ? { inputTokens: resp.usage.input_tokens, outputTokens: resp.usage.output_tokens }
        : undefined,
      stopReason:
        resp.stop_reason === 'end_turn'
          ? 'end_turn'
          : resp.stop_reason === 'max_tokens'
          ? 'max_tokens'
          : resp.stop_reason === 'stop_sequence'
          ? 'stop_sequence'
          : undefined,
      provider: 'anthropic',
    };
  }
}
