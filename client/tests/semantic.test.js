import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { rank } from "../src/services/semantic.js";
import { promptFor, searchText } from "../src/services/practice.js";

test("local MiniLM ranks a paraphrase ahead of unrelated lessons", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    const data = await readFile(new URL("../public" + url, import.meta.url));
    return new Response(data, { headers: { "Content-Length": String(data.length) } });
  });
  const results = await rank(
    "How do I make a page look good on phones?",
    [
      "Database indexing in MongoDB",
      "Responsive web design for mobile screens",
      "Intro to linear algebra",
    ],
    () => {},
    new AbortController().signal,
  );
  assert.equal(results[0].index, 1);
  assert.ok(results.every((hit) => Number.isFinite(hit.score)));
});
test("practice uses saved notes and does not invent missing references", () => {
  assert.deepEqual(promptFor({ videoId: "unknown" }), []);
  assert.equal(promptFor({ videoId: "fNk_zzaMoSs", note: "My reminder" })[1], "My reminder");
  assert.match(searchText({ videoId: "Ip3X9LOh2dk", title: "Determinant" }), /area/);
});
