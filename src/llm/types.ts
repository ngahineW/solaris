/**
 * Provider-agnostic types for Tirea's LLM layer.
 *
 * The whole point of the abstraction is that swapping between AWS Bedrock
 * (production), the direct Anthropic SDK (dev), and a Mock (tests) is a
 * one-line change in app code.
 */

export type Role = 'user' | 'assistant';

export interface Message {
  role: Role;
  content: string;
}

export interface CompletionOptions {
  /** Provider-agnostic model identifier — providers map this to their own. */
  model?: 'claude-sonnet' | 'claude-opus' | 'claude-haiku';
  /** Optional system prompt prepended outside the message list. */
  system?: string;
  /** Hard cap on output tokens. Defaults vary per provider. */
  maxTokens?: number;
  /** 0..1, defaults to 0.7. Tirea defaults to lower (more grounded). */
  temperature?: number;
  /** Optional stop sequences. */
  stopSequences?: string[];
}

export interface Reply {
  /** The model's text response. */
  text: string;
  /** Usage info if the provider exposes it. */
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  /** Whether the model stopped naturally or hit a limit. */
  stopReason?: 'end_turn' | 'max_tokens' | 'stop_sequence';
  /** Provider-tagged for telemetry; never leaked to the user. */
  provider: 'bedrock' | 'anthropic' | 'mock';
}

export interface LLMProvider {
  readonly name: 'bedrock' | 'anthropic' | 'mock';
  complete(messages: Message[], options?: CompletionOptions): Promise<Reply>;
}
