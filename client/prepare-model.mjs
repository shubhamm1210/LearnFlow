import fs from "node:fs/promises";
import { createHash } from "node:crypto";

const dir = "public/minilm";
await fs.mkdir(dir, { recursive: true });
const repo =
  "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/";
const files = {
  "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
  "tokenizer_config.json": "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
  "onnx/model_quantized.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
};
for (const [name, hash] of Object.entries(files)) {
  const dest = dir + "/" + name.split("/").pop();
  const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const prior = await fs.readFile(dest).catch(() => null);
  if (prior && digest(prior) === hash) continue;
  const response = await fetch(repo + name);
  if (!response.ok) throw new Error("Model fetch failed: " + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (digest(bytes) !== hash) throw new Error("Model integrity check failed: " + name);
  await fs.writeFile(dest, bytes);
}
