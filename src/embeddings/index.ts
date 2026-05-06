import * as Comlink from 'comlink';
import type { EmbeddingsApi } from './worker';

/**
 * Main-thread proxy for the embeddings worker.
 *
 * Spins up the worker lazily on first call. The worker holds the
 * model and runs all embedding work off the main thread so UI
 * stays smooth.
 */

let workerProxy: Comlink.Remote<EmbeddingsApi> | null = null;

function getWorker(): Comlink.Remote<EmbeddingsApi> {
  if (workerProxy) return workerProxy;
  if (typeof Worker === 'undefined') {
    throw new Error('Web Workers are not available in this environment');
  }
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  workerProxy = Comlink.wrap<EmbeddingsApi>(worker);
  return workerProxy;
}

/** Compute a 384-dim unit-normalized embedding for `text`. */
export async function embed(text: string): Promise<Float32Array> {
  const w = getWorker();
  return w.embed(text);
}

/** Warm up the model — call this from app boot to pre-load weights. */
export async function warmup(): Promise<void> {
  const w = getWorker();
  return w.warmup();
}

/**
 * Cosine similarity between two unit-normalized vectors.
 * (For unit-normalized inputs cosine = dot product.)
 */
export function similarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) throw new Error('vector dim mismatch');
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/**
 * Top-K nearest neighbors over an in-memory list of embeddings.
 * Used at companion-reply time to retrieve relevant past entries.
 */
export function topK(
  query: Float32Array,
  candidates: { id: string; vec: Float32Array }[],
  k: number
): { id: string; score: number }[] {
  const scored = candidates.map((c) => ({ id: c.id, score: similarity(query, c.vec) }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

/** Pack a Float32Array as a base64 string for storage in the encrypted column. */
export function packVector(v: Float32Array): string {
  const bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

export function unpackVector(s: string): Float32Array {
  const bin = atob(s);
  const buf = new ArrayBuffer(bin.length);
  const u8 = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Float32Array(buf);
}
