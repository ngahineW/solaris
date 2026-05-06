/// <reference lib="webworker" />
/**
 * Embeddings Web Worker.
 *
 * Loads `all-MiniLM-L6-v2` (~25MB) via @huggingface/transformers and
 * answers `embed(text)` requests with a Float32Array of 384 floats.
 *
 * Model + weights load once; subsequent calls are ~50ms on a phone.
 */

import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import * as Comlink from 'comlink';

let pipelinePromise: Promise<FeatureExtractionPipeline> | null = null;

async function ensurePipeline(): Promise<FeatureExtractionPipeline> {
  if (!pipelinePromise) {
    pipelinePromise = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
      // dtype is provided by transformers v3+; quantized variant runs faster on CPU.
      dtype: 'q8',
    }) as Promise<FeatureExtractionPipeline>;
  }
  return pipelinePromise;
}

const api = {
  /** Compute a unit-normalized 384-dim embedding for a single string. */
  async embed(text: string): Promise<Float32Array> {
    const p = await ensurePipeline();
    const output = await p(text, { pooling: 'mean', normalize: true });
    return new Float32Array(output.data as Float32Array | number[]);
  },

  /** Pre-load the model so the first user-facing call is fast. */
  async warmup(): Promise<void> {
    await ensurePipeline();
  },
};

export type EmbeddingsApi = typeof api;
Comlink.expose(api);
