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

import {
  recallCard,
  clusters,
  groupVideos,
  rate,
  sentences,
  summarize,
  timestamp,
} from "../src/services/tracker.js";
test("AI grouping preserves all lessons and groups related titles", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    const data = await readFile(new URL("../public" + url, import.meta.url));
    return new Response(data, { headers: { "Content-Length": String(data.length) } });
  });
  const groups = await groupVideos(
    [
      "CSS background colors",
      "CSS color gradients",
      "Vector spaces in algebra",
      "Vectors and linear algebra",
    ].map((title) => ({ title })),
  );
  assert.equal(groups.length, 2);
  assert.deepEqual(
    groups.map((g) => g.indices),
    [
      [0, 1],
      [2, 3],
    ],
  );
  assert.equal(
    clusters(
      ["same", "same"],
      [
        [1, 0],
        [1, 0],
      ],
    ).length,
    1,
  );
});
test("summaries select only source passages and exclude promotions", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    const data = await readFile(new URL("../public" + url, import.meta.url));
    return new Response(data, { headers: { "Content-Length": String(data.length) } });
  });
  const text =
    "A matrix transforms one vector into another. Each column describes an image of a basis vector. Multiplication combines transformations.\nSubscribe to this channel for more lectures.";
  const result = await summarize("Matrix transformations", text);
  assert.ok(result.length > 0 && result.length < 3);
  assert.ok(result.every((s) => text.includes(s) && !s.includes("Subscribe")));
  assert.deepEqual(sentences("Subscribe now!\nhttps://example.com"), []);
  assert.deepEqual(await summarize("empty", ""), []);
});
test("review intervals expand, reset and cap at thirty days", () => {
  const start = new Date(2026, 0, 1, 16, 30);
  const first = rate({}, false, start);
  assert.equal(first.interval, 3);
  assert.equal(new Date(first.due).getDate(), 4);
  assert.equal(rate(first, false).interval, 6);
  assert.equal(rate(first, true).interval, 1);
  assert.equal(rate({ interval: 24 }, false).interval, 30);
  assert.equal(timestamp(75), "1:15");
});

test("a recall card hides a source term and declines empty input", () => {
  const card = recallCard("Each column describes a transformation of a basis vector.");
  assert.equal(card.answer, "transformation");
  assert.ok(!card.question.includes(card.answer));
  assert.equal(recallCard(""), null);
});
