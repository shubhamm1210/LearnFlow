import { useEffect, useRef, useState } from "react";
import { groupVideos, cleanTitle } from "../services/tracker";
import { getVideoTopics } from "../utils";

export default function Sections({ videos, onOpen, courseId }) {
  const key = "lf:sections:" + courseId;
  const signature = JSON.stringify(videos.map((v) => v.videoId));
  const [cached] = useState(() => {
    try {
      const prior = JSON.parse(sessionStorage.getItem(key));
      return prior?.signature === signature ? prior.groups : [];
    } catch {
      return [];
    }
  });
  const [mode, setMode] = useState(cached.length ? "ai" : "topics");
  const [groups, setGroups] = useState(cached);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(-1);
  const ref = useRef(null);
  useEffect(() => () => ref.current?.abort(), []);
  async function generate() {
    setSelected(-1);
    if (groups.length) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ signature, groups }));
      } catch {
        /* Keep the in-memory grouping. */
      }
      setMode("ai");
      return;
    }
    const job = new AbortController();
    ref.current = job;
    setBusy(true);
    setMessage("Loading MiniLM on this device…");
    try {
      const result = await groupVideos(
        videos,
        (n) => setMessage("Grouping " + n + " / " + videos.length + " videos"),
        job.signal,
      );
      if (!job.signal.aborted) {
        setGroups(result);
        try {
          sessionStorage.setItem(key, JSON.stringify({ signature, groups: result }));
        } catch {
          /* Keep the in-memory grouping. */
        }
        setMode("ai");
        setMessage("");
      }
    } catch {
      setMessage("AI unavailable. You can still use the original topic labels.");
    } finally {
      setBusy(false);
    }
  }
  const map = new Map();
  videos.forEach((v, i) =>
    getVideoTopics(v).forEach((t) => {
      if (!map.has(t)) map.set(t, []);
      map.get(t).push(i);
    }),
  );
  const sections = mode === "ai" ? groups : [...map].map(([label, indices]) => ({ label, indices }));
  return (
    <section className="outline" id="sections">
      <div className="outline-head">
        <h2>Course outline</h2>
        <div className="tools">
          <button
            disabled={busy}
            aria-pressed={mode === "topics"}
            onClick={() => {
              setMode("topics");
              setMessage("");
              sessionStorage.removeItem(key);
              setSelected(-1);
            }}
          >
            Topic labels
          </button>
          <button disabled={busy} aria-pressed={mode === "ai"} onClick={generate}>
            Group with AI
          </button>
        </div>
      </div>
      <p role="status">
        {message ||
          (mode === "ai"
            ? "MiniLM grouped similar titles. Each section takes its name from a representative lesson."
            : "Videos can appear under multiple labels. Group with AI to organise similar titles on this device.")}
      </p>
      <div className="chips">
        <button aria-pressed={selected === -1} onClick={() => setSelected(-1)}>
          All sections
        </button>
        {sections.map(({ label }, i) => (
          <button key={i} aria-pressed={selected === i} onClick={() => setSelected(i)}>
            {label}
          </button>
        ))}
      </div>
      {sections.map(({ label, indices }, i) =>
        selected !== -1 && i !== selected ? null : (
          <details key={mode + i + selected} open={selected === i || (i === 0 && indices.length <= 8)}>
            <summary>
              {label}{" "}
              <small>
                {indices.filter((j) => videos[j].completed).length} / {indices.length} complete
              </small>
            </summary>
            {indices.map((j) => (
              <button
                className="outline-item"
                key={j}
                onClick={() => onOpen({ id: videos[j]._id, tab: "Summary" })}
              >
                <span>{videos[j].completed ? "✓" : String(j + 1).padStart(2, "0")}</span>
                {cleanTitle(videos[j].title)}
                <span>Summary ↗</span>
              </button>
            ))}
          </details>
        ),
      )}
    </section>
  );
}
