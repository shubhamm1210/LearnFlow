export function cleanTitle(title) {
  return (
    title
      .replace(/^(?:chapter|lecture|lesson|part|video|episode|day)?\s*#?\d{1,3}\s*[.:|)-]\s*/i, "")
      .split(/\s+\|\s+/)[0]
      .trim() || title
  );
}
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
async function vectors(texts, progress, signal) {
  const { encode } = await import("./semantic.js");
  const rows = [];
  for (let i = 0; i < texts.length; i += 8) {
    signal?.throwIfAborted();
    rows.push(...(await encode(texts.slice(i, i + 8))));
    progress?.(rows.length);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return rows;
}

// Group around representative lesson titles, retaining every lesson exactly once.
export function clusters(labels, rows) {
  if (!rows.length) return [];
  const seeds = [0];
  const nearest = rows.map((r) => dot(r, rows[0]));
  const limit = Math.min(24, Math.ceil(Math.sqrt(rows.length)));
  while (seeds.length < limit) {
    const min = Math.min(...nearest);
    if (min > 0.68) break;
    const next = nearest.indexOf(min);
    seeds.push(next);
    rows.forEach((r, i) => {
      nearest[i] = Math.max(nearest[i], dot(r, rows[next]));
    });
  }
  const groups = seeds.map((seed) => ({ label: labels[seed], indices: [] }));
  rows.forEach((r, i) => {
    const scores = seeds.map((seed) => dot(r, rows[seed]));
    groups[scores.indexOf(Math.max(...scores))].indices.push(i);
  });
  return groups.filter((g) => g.indices.length).sort((a, b) => a.indices[0] - b.indices[0]);
}
export async function groupVideos(videos, progress, signal) {
  const labels = videos.map((v) => cleanTitle(v.title));
  return clusters(labels, await vectors(labels, progress, signal));
}

export function sentences(source) {
  const lines = source
    .split(/^thanks (?:also )?to|^caption credits|^subtitle credits|^About 3Blue1Brown/im)[0]
    .replace(/<[^>]+>/g, " ")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !/-->|^WEBVTT|^\d+$|https?:|www\.|subscribe|patreon|sponsor|support (my|this)|follow me|merch|twitter|instagram|affiliate|discord|newsletter|discount|copyright|donate|thanks to|music by|^#/i.test(
          l,
        ),
    );
  return [
    ...new Set(
      lines
        .join(" ")
        .replace(/\s+/g, " ")
        .split(/(?<=[.!?।])\s+/)
        .flatMap((s) => s.match(/.{1,300}(?:\s|$)/gu) || [])
        .map((s) => s.trim())
        .filter((s) => s.length >= 25),
    ),
  ];
}
export async function summarize(title, source, signal, progress) {
  const parts = sentences(source);
  if (!parts.length) return [];
  const points =
    parts.length > 96
      ? Array.from({ length: 96 }, (_, i) => parts[Math.round((i * (parts.length - 1)) / 95)])
      : parts;
  const [q, ...rows] = await vectors([cleanTitle(title), ...points], progress, signal);
  const mean = rows[0].map((_, i) => rows.reduce((n, r) => n + r[i], 0) / rows.length);
  const picks = [];
  // Keep context when the reference is already brief.
  while (picks.length < Math.min(3, Math.max(2, Math.ceil(rows.length / 2)))) {
    const scores = rows.map((r, i) => {
      const duplicate = Math.max(0, ...picks.map((j) => dot(r, rows[j])));
      if (picks.includes(i) || duplicate > 0.88) return -Infinity;
      return 0.55 * dot(q, r) + 0.45 * dot(mean, r) - 0.3 * duplicate;
    });
    const best = Math.max(...scores);
    if (!Number.isFinite(best)) break;
    picks.push(scores.indexOf(best));
  }
  return picks.sort((a, b) => a - b).map((i) => points[i]);
}

export function timestamp(s) {
  return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
}
export function readTracker(course) {
  try {
    return JSON.parse(localStorage.getItem("lf:track:" + course) || "{}");
  } catch {
    return {};
  }
}
export function saveTracker(course, video, patch) {
  const tracker = readTracker(course);
  const item = { ...tracker[video], ...patch };
  tracker[video] = item;
  localStorage.setItem("lf:track:" + course, JSON.stringify(tracker));
  return item;
}
export function rate(last, again, now = new Date()) {
  const interval = again ? 1 : Math.min(30, Math.max(3, (last.interval || 0) * 2));
  const due = new Date(now);
  due.setDate(due.getDate() + interval);
  due.setHours(0, 0, 0, 0);
  return { due: due.getTime(), interval, again };
}

export function recallCard(source) {
  const text = sentences(source)[0] || "";
  const words = text.match(/[\p{L}]{5,}/gu) || [];
  const word = words
    .filter(
      (w) => !/^(which|these|those|where|first|about|their|there|would|could|using|other)$/i.test(w),
    )
    .sort((a, b) => b.length - a.length)[0];
  return word ? { question: text.replaceAll(word, "_____"), answer: word } : null;
}
