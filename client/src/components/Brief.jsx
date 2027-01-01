import { useState, useRef, useEffect } from "react";
import api from "../api/axios";
import { summarize, sentences } from "../services/tracker";
import { promptFor } from "../services/practice";

export default function Brief({ video, onResult, prior }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const job = useRef();
  useEffect(() => () => job.current?.abort(), []);
  async function run() {
    const controller = new AbortController();
    job.current = controller;
    const signal = controller.signal;
    setBusy(true);
    setStatus("Reading source…");
    try {
      let source = text.trim(),
        label = "Pasted transcript";
      if (!source) {
        label = "YouTube description";
        try {
          source = (await api.get("/video/" + video.videoId, { signal, timeout: 45000 })).data
            .description;
        } catch {
          source = "";
        }
        signal.throwIfAborted();
        if (sentences(source).length < 2) {
          const reference = promptFor(video)[1];
          if (reference) {
            source = reference;
            label = video.note?.trim() ? "Your note" : "Starter reference";
          }
        }
      }
      const count = sentences(source).length;
      if (!count) {
        onResult(null);
        setStatus("No usable text found. Paste a transcript or save a longer note to summarise.");
        return;
      }
      setStatus("Loading MiniLM on this device…");
      const points = await summarize(video.title, source, signal, (n) =>
        setStatus("Reading " + (n - 1) + " of " + Math.min(count, 96) + " passages…"),
      );
      signal.throwIfAborted();
      onResult({ points, label, count });
      setStatus("");
    } catch {
      if (!signal.aborted) setStatus("Could not load the model. Check your connection and try again.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="exercise">
      <h3>Video summary</h3>
      {prior && (
        <>
          <small>
            {prior.label} ·{" "}
            {prior.count === 1
              ? "Single excerpt"
              : prior.count > 96
                ? "96 sampled passages"
                : "AI-selected excerpts"}
          </small>
          <ul className="keypoints">
            {prior.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </>
      )}
      <p>
        MiniLM selects key sentences from the creator’s description, with notes or starter material as a
        fallback. For spoken content, paste the transcript.
      </p>
      <details>
        <summary>Use a transcript instead</summary>
        <textarea
          value={text}
          maxLength={150000}
          onChange={(e) => setText(e.target.value)}
          aria-label="Video transcript"
          placeholder="Paste captions or transcript here…"
        />
        <small>Processed locally. Cleared when you leave this tab.</small>
      </details>
      <button className="inkbtn" disabled={busy} onClick={run}>
        {text.trim() ? "Summarise transcript" : prior ? "Refresh summary" : "Generate summary"}
      </button>
      <p role="status">{status}</p>
    </div>
  );
}
