import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web/wasm";

let ready;
async function init() {
  ort.env.wasm.numThreads = 1;
  const json = async (name) => (await fetch("/minilm/" + name + ".json")).json();
  const [vocab, config, session] = await Promise.all([
    json("tokenizer"),
    json("tokenizer_config"),
    ort.InferenceSession.create("/minilm/model_quantized.onnx", { executionProviders: ["wasm"] }),
  ]);
  return { tokenizer: new Tokenizer(vocab, config), session };
}

// Mean pool the token embeddings, ignoring padding, then normalise for cosine search.
export async function encode(texts) {
  ready ??= init().catch((err) => {
    ready = null;
    throw err;
  });
  const { tokenizer, session } = await ready;
  const rows = texts.map((text) => {
    const ids = tokenizer.encode(text).ids;
    return ids.length > 96 ? [...ids.slice(0, 95), ids.at(-1)] : ids;
  });
  const width = Math.max(...rows.map((row) => row.length));
  const tensor = (fn) =>
    new ort.Tensor(
      "int64",
      BigInt64Array.from(
        rows.flatMap((row) => Array.from({ length: width }, (_, i) => BigInt(fn(row, i)))),
      ),
      [rows.length, width],
    );
  const output = await session.run({
    input_ids: tensor((r, i) => r[i] ?? 0),
    attention_mask: tensor((r, i) => (i < r.length ? 1 : 0)),
    token_type_ids: tensor(() => 0),
  });
  const hidden = output[session.outputNames[0]];
  const dim = hidden.dims[2];
  const result = rows.map((row, b) => {
    const vec = new Float32Array(dim);
    for (let i = 0; i < row.length; i++) {
      const start = (b * width + i) * dim;
      for (let j = 0; j < dim; j++) vec[j] += hidden.data[start + j];
    }
    const norm = Math.hypot(...vec) || 1;
    return vec.map((x) => x / norm);
  });
  Object.values(output).forEach((t) => t.dispose());
  return result;
}

const similarity = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
export async function rank(query, texts, progress, signal) {
  const [q] = await encode([query]);
  const results = [];
  for (let i = 0; i < texts.length; i += 8) {
    signal.throwIfAborted();
    const batch = await encode(texts.slice(i, i + 8));
    batch.forEach((v, j) => results.push({ index: i + j, score: similarity(q, v) }));
    progress(results.length);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return results.sort((a, b) => b.score - a.score);
}
