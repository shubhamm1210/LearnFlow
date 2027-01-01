import { useEffect, useRef, useState } from "react";
import { promptFor, searchText } from "../services/practice";
import { getVideoTopics } from "../utils";

function Practice({ video, openNotes }) {
  const [prompt, reference] = promptFor(video);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("");
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function check() {
    const abort = new AbortController();
    controller.current = abort;
    setStatus("Loading MiniLM…");
    try {
      const { rank } = await import("../services/semantic");
      const parts = reference
        .split(/(?<=[.!?])\s+|\n+/)
        .filter(Boolean)
        .flatMap((s) => s.match(/.{1,280}/g) || []);
      const ranked = await rank(answer, parts, () => setStatus("Comparing ideas…"), abort.signal);
      setResult({
        closest: parts[ranked[0].index],
        review: ranked.length > 1 ? parts[ranked.at(-1).index] : null,
      });
      setStatus("");
    } catch {
      setStatus("The model couldn’t load. Reveal the reference to review it yourself.");
    }
  }
  if (!reference)
    return (
      <div className="exercise">
        <h3>What was the main idea?</h3>
        <p>
          Save a note for this lesson first. Then practise from memory and compare your answer with what
          you wrote.
        </p>
        <button className="inkbtn" onClick={openNotes}>
          Write my note →
        </button>
      </div>
    );
  return (
    <div className="exercise">
      <h3>{prompt}</h3>
      <textarea
        aria-label="Your practice answer"
        value={answer}
        maxLength={450}
        onChange={(e) => {
          setAnswer(e.target.value);
          setResult(null);
        }}
        placeholder="Explain it in your own words…"
      />
      <div className="tools">
        <button className="inkbtn" onClick={check} disabled={!answer.trim() || status.includes("…")}>
          Compare with AI
        </button>
        <button onClick={() => setResult({ reference })}>Reveal reference</button>
      </div>
      <p role="status">{status}</p>
      {result && (
        <div className="feedback">
          {result.closest ? (
            <>
              <strong>Closest idea in the reference</strong>
              <p>{result.closest}</p>
              {result.review && (
                <>
                  <strong>Compare this part too</strong>
                  <p>{result.review}</p>
                </>
              )}
              <small>
                Similarity measures related wording and ideas. Check facts and signs yourself.
              </small>
            </>
          ) : (
            <p>{reference}</p>
          )}
        </div>
      )}
      <small>
        MiniLM runs on your device · About 35 MB on first use · Compares text, never grades correctness.
      </small>
    </div>
  );
}

export default function StudyRoom({ course, device, onSave, onToggle, saving, notice, requested }) {
  const videos = course.videos;
  const [selected, setSelected] = useState(
    () => videos.find((v) => !v.completed)?._id ?? videos[0]?._id,
  );
  const [tab, setTab] = useState(location.hash === "#practice" ? "Practice" : "Notes");
  const [drafts, setDrafts] = useState({});
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [status, setStatus] = useState("");
  const [playing, setPlaying] = useState(false);
  const ref = useRef(null);
  const abort = useRef(null);
  useEffect(() => () => abort.current?.abort(), []);
  const video = videos.find((v) => v._id === selected);
  const draft = drafts[selected] ?? video?.note ?? "";
  const dirty = draft !== (video?.note ?? "");
  const pending = videos.some((v) => drafts[v._id] != null && drafts[v._id] !== (v.note ?? ""));
  useEffect(() => {
    if (!pending) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);
  useEffect(() => {
    if (!requested) return;
    setSelected(requested.id);
    setPlaying(false);
    setTab("Notes");
    ref.current?.scrollIntoView({ block: "start" });
  }, [requested]);
  if (!video) return null;
  const position = videos.indexOf(video);
  function select(v) {
    setSelected(v._id);
    setPlaying(false);
    setTab("Notes");
    ref.current.scrollIntoView({ block: "start" });
  }
  async function find(e) {
    e.preventDefault();
    if (!query.trim()) return;
    abort.current?.abort();
    const job = new AbortController();
    abort.current = job;
    setStatus("Loading MiniLM…");
    try {
      const { rank } = await import("../services/semantic");
      const hits = await rank(
        query,
        videos.map(searchText),
        (n) => {
          if (!job.signal.aborted) setStatus("Read " + n + " of " + videos.length);
        },
        job.signal,
      );
      if (!job.signal.aborted) {
        setResults(hits.slice(0, 5).map((h) => h.index));
        setStatus("Closest lessons by meaning");
      }
    } catch {
      if (!job.signal.aborted) setStatus("AI search unavailable. Use the lesson search below.");
    }
  }
  return (
    <section className="room" ref={ref}>
      <div className="viewer">
        {playing ? (
          <iframe
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            src={"https://www.youtube-nocookie.com/embed/" + video.videoId + "?autoplay=1"}
          />
        ) : (
          <button className="cover" aria-label="Play lesson" onClick={() => setPlaying(true)}>
            <img src={"https://i.ytimg.com/vi/" + video.videoId + "/hqdefault.jpg"} alt="" />
            <span>▶</span>
          </button>
        )}
        <div className="tools">
          <small>
            LESSON {position + 1} / {videos.length}
          </small>
          <a href={"https://www.youtube.com/watch?v=" + video.videoId} target="_blank" rel="noreferrer">
            Open on YouTube ↗
          </a>
        </div>
        <h2>{video.title}</h2>
        <div className="tools">
          <button className="inkbtn" disabled={saving} onClick={() => onToggle(selected)}>
            {video.completed ? "✓ Completed · Undo" : "Mark complete"}
          </button>
          <button disabled={!position} onClick={() => select(videos[position - 1])}>
            ← Previous
          </button>
          <button disabled={position === videos.length - 1} onClick={() => select(videos[position + 1])}>
            Next →
          </button>
        </div>
      </div>
      <div className="notebook">
        <div className="switches">
          {["Notes", "Practice", "AI search"].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        {notice && <p role="alert">{notice}</p>}
        {tab === "Notes" ? (
          <div className="exercise">
            <small>{getVideoTopics(video).join(" · ")}</small>
            <h3>What stuck with you?</h3>
            <textarea
              rows="7"
              aria-label="Lesson notes"
              maxLength={3000}
              value={draft}
              onChange={(e) => setDrafts({ ...drafts, [selected]: e.target.value })}
              placeholder="A key idea, an example, a question to revisit…"
            />
            <div className="tools">
              <button
                disabled={!dirty || saving}
                className="inkbtn"
                onClick={() => onSave(selected, draft)}
              >
                Save note
              </button>
              <small role="status">
                {dirty ? "Unsaved draft" : device ? "Device library" : "Account library"}
              </small>
            </div>
            <p>
              {device
                ? "Saved notes stay in this browser."
                : "Saved notes follow your account across devices."}{" "}
              Switch to Practice to test your recall.
            </p>
          </div>
        ) : tab === "Practice" ? (
          dirty ? (
            <div className="exercise">
              Save your note before practising.{" "}
              <button onClick={() => setTab("Notes")}>Back to notes</button>
            </div>
          ) : (
            <Practice key={selected} video={video} openNotes={() => setTab("Notes")} />
          )
        ) : (
          <div className="exercise">
            <h3>Find an idea</h3>
            <p>Search by meaning across lesson titles and saved note excerpts.</p>
            <form onSubmit={find}>
              <input
                aria-label="Search by meaning"
                value={query}
                maxLength={220}
                onChange={(e) => {
                  abort.current?.abort();
                  setResults(null);
                  setStatus("");
                  setQuery(e.target.value);
                }}
                placeholder="Which lesson covers area scaling?"
              />
              <button className="inkbtn" disabled={!query.trim()}>
                Find lessons →
              </button>
            </form>
            <p role="status">{status}</p>
            {results?.map((i) => (
              <button key={i} className="hit" onClick={() => select(videos[i])}>
                {i + 1}. {videos[i].title} ↗
              </button>
            ))}
            <small>MiniLM · On device · About 35 MB on first use</small>
          </div>
        )}
      </div>
    </section>
  );
}
