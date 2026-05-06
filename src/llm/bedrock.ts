import AnthropicBedrock from '@anthropic-ai/bedrock-sdk';
import type { LLMProvider, Message, CompletionOptions, Reply } from './types';

/**
 * AWS Bedrock provider — production path.
 *
 * Uses Anthropic's official Bedrock SDK, which handles SigV4 signing.
 * Credentials are picked up from the standard AWS chain (env, IAM role,
 * etc.) on the server. This provider is intended to be invoked from a
 * server / edge function, never directly from the browser.
 *
 * Bedrock model IDs differ from direct API IDs — they're prefixed with
 * the provider name and inference-profile region.
 */

type BedrockModelId =
  | 'us.anthropic.claude-sonnet-4-5-20250929-v1:0'
  | 'us.anthropic.claude-opus-4-5-20250929-v1:0'
  | 'us.anthropic.claude-haiku-4-5-20251001-v1:0';

const MODEL_MAP: Record<NonNullable<CompletionOptions['model']>, BedrockModelId> = {
  'claude-sonnet': 'us.anthropic.claude-sonnet-4-5-20250929-v1:0',
  'claude-opus': 'us.anthropic.claude-opus-4-5-20250929-v1:0',
  'claude-haiku': 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
};

export interface BedrockProviderOptions {
  region: string;
  awsAccessKey?: string;
  awsSecretKey?: string;
  awsSessionToken?: string;
}

export class BedrockProvider implements LLMProvider {
  readonly name = 'bedrock' as const;
  private client: AnthropicBedrock;

  constructor(opts: BedrockProviderOptions) {
    // Anthropic SDK's Bedrock client requires either both keys supplied
    // (SecretOnly) OR no keys (chain-resolved). We never pass just one.
    if (opts.awsAccessKey && opts.awsSecretKey) {
      this.client = new AnthropicBedrock({
        awsRegion: opts.region,
        awsAccessKey: opts.awsAccessKey,
        awsSecretKey: opts.awsSecretKey,
        awsSessionToken: opts.awsSessionToken,
      });
    } else {
      this.client = new AnthropicBedrock({ awsRegion: opts.region });
    }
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
      .filter((c) => c.type === 'text')
      .map((c) => (c as { text: string }).text)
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
      provider: 'bedrock',
    };
  }
}
