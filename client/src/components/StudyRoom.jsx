import Brief from "./Brief";
import { Playback, Review } from "./Tracker";
import { readTracker, recallCard } from "../services/tracker";
import { useEffect, useRef, useState } from "react";
import { promptFor, searchText } from "../services/practice";
import { getVideoTopics } from "../utils";

function QuickCheck({ source }) {
  const card = recallCard(source);
  const [guess, setGuess] = useState("");
  const [checked, setChecked] = useState(false);
  if (!card) return null;
  return (
    <details className="quick-check">
      <summary>Quick quiz · missing word</summary>
      <p>{card.question}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(true);
        }}
      >
        <input
          aria-label="Missing word"
          placeholder="Your answer"
          required
          value={guess}
          onChange={(e) => {
            setGuess(e.target.value);
            setChecked(false);
          }}
        />
        <button className="inkbtn">Check answer</button>
      </form>
      {checked && (
        <p role="status">
          {guess.trim().toLowerCase() === card.answer.toLowerCase()
            ? "Correct."
            : "The reference uses “" + card.answer + "”."}
        </p>
      )}
    </details>
  );
}

function Practice({ video, openNotes, course, brief }) {
  const [prompt, reference] = promptFor(video)[1]
    ? promptFor(video)
    : ["What do you remember about " + video.title + "?", brief?.points.join(" ")];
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
        <p>Generate a summary or save a note first. Then compare your answer with what you wrote.</p>
        <button className="inkbtn" onClick={openNotes}>
          Write my note →
        </button>
      </div>
    );
  return (
    <div className="exercise">
      <QuickCheck source={reference} />
      <h3>{prompt}</h3>
      <small>
        {video.note?.trim()
          ? "Based on your saved note"
          : promptFor(video)[1]
            ? "Starter reference"
            : "Based on summary excerpts"}
      </small>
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
          <Review course={course} video={video._id} />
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
  const [selected, setSelected] = useState(() => {
    const history = readTracker(course._id);
    const lesson = new URLSearchParams(location.search).get("lesson");
    const resume = videos
      .filter((v) => !v.completed && history[v._id]?.seconds)
      .sort((a, b) => history[b._id].seen - history[a._id].seen)[0];
    return (
      videos.find((v) => v._id === lesson)?._id ??
      resume?._id ??
      videos.find((v) => !v.completed)?._id ??
      videos[0]?._id
    );
  });
  const [tab, setTab] = useState(
    location.hash === "#practice" ? "Practice" : location.hash === "#summary" ? "Summary" : "Notes",
  );
  const [drafts, setDrafts] = useState({});
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [status, setStatus] = useState("");
  const [briefs, setBriefs] = useState({});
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
    setTab(requested.tab || "Notes");
    ref.current?.scrollIntoView({ block: "start" });
  }, [requested]);
  if (!video) return null;
  const position = videos.indexOf(video);
  function select(v) {
    setSelected(v._id);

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
        <Playback
          onStamp={(stamp) => {
            setTab("Notes");
            setDrafts({ ...drafts, [selected]: draft + (draft ? "\n" : "") + "[" + stamp + "] " });
          }}
          key={selected}
          video={video}
          course={course._id}
        />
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
          {["Notes", "Summary", "Practice", "AI search"].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        {notice && <p role="alert">{notice}</p>}
        {tab === "Summary" ? (
          <Brief
            key={selected}
            video={video}
            prior={briefs[selected]}
            onResult={(b) => setBriefs((old) => ({ ...old, [selected]: b }))}
          />
        ) : tab === "Notes" ? (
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
            <Practice
              course={course._id}
              brief={briefs[selected]}
              key={selected}
              video={video}
              openNotes={() => setTab("Notes")}
            />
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
