import { Hono } from 'hono';
import { z } from 'zod';
import AnthropicBedrock from '@anthropic-ai/bedrock-sdk';

/**
 * LLM proxy endpoint.
 *
 * The client decrypts context locally and ships plaintext here. We
 * forward to AWS Bedrock with SigV4 signing and stream the response
 * back. Plaintext exists in this process's memory only for the duration
 * of the call — never persisted, never logged.
 *
 * The Bedrock SDK reads AWS credentials from the standard chain
 * (env vars, IAM role, instance profile). In production the server
 * runs with an IAM role that has only `bedrock:InvokeModel` for the
 * specific model IDs Tirea uses.
 */

export const llm = new Hono();

const MessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
});

const RequestSchema = z.object({
  model: z.enum(['claude-sonnet', 'claude-opus', 'claude-haiku']).default('claude-sonnet'),
  system: z.string().optional(),
  messages: z.array(MessageSchema),
  maxTokens: z.number().int().positive().max(4096).optional(),
  temperature: z.number().min(0).max(1).optional(),
});

const MODEL_MAP = {
  'claude-sonnet': 'us.anthropic.claude-sonnet-4-5-20250929-v1:0',
  'claude-opus': 'us.anthropic.claude-opus-4-5-20250929-v1:0',
  'claude-haiku': 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
} as const;

llm.post('/complete', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.message }, 400);

  // TODO: authenticate via session token (same as sync).

  const region = process.env.AWS_REGION ?? 'us-east-1';
  const client = new AnthropicBedrock({ awsRegion: region });

  const { model, system, messages, maxTokens, temperature } = parsed.data;
  try {
    const resp = await client.messages.create({
      model: MODEL_MAP[model],
      system,
      max_tokens: maxTokens ?? 1024,
      temperature: temperature ?? 0.7,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });
    const text = resp.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as { text: string }).text)
      .join('');
    return c.json({
      text,
      usage: resp.usage,
      stopReason: resp.stop_reason,
      provider: 'bedrock',
    });
  } catch (err) {
    console.error('bedrock call failed', err);
    return c.json({ error: 'llm_failure' }, 502);
  }
});
