import { useEffect, useRef, useState } from "react";
import { readTracker, saveTracker, timestamp, rate } from "../services/tracker";

export function Theme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  return (
    <button
      className="theme-toggle"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      title={dark ? "Use light theme" : "Use dark theme"}
      onClick={() => {
        const mode = dark ? "light" : "dark";
        document.documentElement.dataset.theme = mode;
        localStorage.setItem("lf:theme", mode);
        setDark(!dark);
      }}
    >
      {dark ? "☀" : "☾"}
    </button>
  );
}

let loader;
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (loader ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = reject;
    document.head.appendChild(script);
  }));
}
export function Playback({ course, video, onStamp }) {
  const frame = useRef(null);
  const player = useRef(null);
  const [item, setItem] = useState(() => readTracker(course)[video._id] || {});
  const [playing, start] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [from, setFrom] = useState(item.seconds || 0);
  useEffect(() => {
    if (!playing) return;
    let disposed = false,
      interval,
      ended = false;
    function persist(seconds) {
      if (!Number.isFinite(seconds) || seconds < 1 || ended) return;
      try {
        saveTracker(course, video._id, { seconds: Math.floor(seconds), seen: Date.now() });
      } catch {
        setError("Browser storage unavailable.");
      }
    }
    const save = () => persist(player.current?.getCurrentTime?.());
    window.addEventListener("pagehide", save);
    youtube()
      .then((YT) => {
        if (disposed) return;
        player.current = new YT.Player(frame.current, {
          events: {
            onReady: () => {
              if (!disposed) {
                setReady(true);
                interval = setInterval(save, 5000);
              }
            },
            onStateChange: ({ data }) => {
              if (disposed) return;
              if (data === 0) {
                ended = true;
                saveTracker(course, video._id, { seconds: 0 });
              }
              if (data === 1) ended = false;
              if (data === 2) save();
            },
            onError: () => setError("Playback unavailable here. Open the video on YouTube."),
          },
        });
      })
      .catch(() => setError("Playback controls unavailable. Open on YouTube."));
    return () => {
      disposed = true;
      clearInterval(interval);
      window.removeEventListener("pagehide", save);
      save();
      player.current?.destroy?.();
      player.current = null;
    };
  }, [playing, course, video._id]);
  function jump(n) {
    if (ready) {
      player.current.seekTo(n, true);
      player.current.playVideo();
    } else {
      setFrom(n);
      start(true);
    }
  }
  const marks = item.marks || [];
  function bookmark() {
    const n = Math.floor(player.current.getCurrentTime());
    setItem(
      saveTracker(course, video._id, { marks: [...new Set([...marks, n])].sort((a, b) => a - b) }),
    );
  }
  return (
    <>
      {playing ? (
        <div className="playing">
          <iframe
            ref={frame}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            src={
              "https://www.youtube-nocookie.com/embed/" +
              video.videoId +
              "?enablejsapi=1&playsinline=1&autoplay=1&origin=" +
              encodeURIComponent(location.origin) +
              "&start=" +
              from
            }
          />
        </div>
      ) : (
        <button className="cover" aria-label="Play lesson" onClick={() => start(true)}>
          <img src={"https://i.ytimg.com/vi/" + video.videoId + "/hqdefault.jpg"} alt="" />
          <span>▶</span>
          {from > 0 && <b>Resume at {timestamp(from)}</b>}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {(ready || marks.length > 0) && (
        <div className="bookmark-list">
          {ready && <button onClick={bookmark}>＋ Bookmark time</button>}
          {ready && (
            <button onClick={() => onStamp(timestamp(player.current.getCurrentTime()))}>
              ＋ Timestamp note
            </button>
          )}
          {marks.map((m) => (
            <button key={m} onClick={() => jump(m)}>
              {timestamp(m)}
            </button>
          ))}
          <small>On this device</small>
        </div>
      )}
    </>
  );
}

export function Review({ course, video }) {
  const [due, setDue] = useState(() => readTracker(course)[video]?.due);
  function schedule(again) {
    const plan = rate(readTracker(course)[video] || {}, again);
    setDue(saveTracker(course, video, plan).due);
  }
  return (
    <div className="self-rate">
      <strong>How did that feel?</strong>
      <div className="tools">
        <button onClick={() => schedule(true)}>Review tomorrow</button>
        <button onClick={() => schedule(false)}>Got it · space out</button>
      </div>
      {due && <small>Next review on this device · {new Date(due).toLocaleDateString()}</small>}
    </div>
  );
}

export function Agenda({ courses, device }) {
  const rows = courses.flatMap((c) => {
    const history = readTracker(c._id);
    return c.videos.map((v) => ({ v, c, ...history[v._id] }));
  });
  const resumed = rows.filter((r) => !r.v.completed && r.seconds).sort((a, b) => b.seen - a.seen)[0];
  const next = resumed || rows.find((r) => !r.v.completed);
  const review = rows.filter((r) => r.due).sort((a, b) => a.due - b.due);
  const path = (r) => (device ? "/study/" : "/course/") + r.c._id + "?lesson=" + r.v._id;
  if (!rows.length) return null;
  return (
    <section className="agenda">
      <div>
        {next ? (
          <>
            <small>{resumed ? "RESUME · " + timestamp(next.seconds) : "NEXT UNFINISHED"}</small>
            <a href={path(next)}>{next.v.title} ↗</a>
            <p>{next.c.playlistTitle}</p>
          </>
        ) : (
          <strong>All caught up</strong>
        )}
      </div>
      <div>
        <small>REVISION · THIS DEVICE</small>
        {review.length ? (
          review.slice(0, 3).map((r) => (
            <a key={path(r)} href={path(r) + "#practice"}>
              {r.due <= Date.now() ? "Due" : new Date(r.due).toLocaleDateString()} · {r.v.title} ↗
            </a>
          ))
        ) : (
          <p>Rate a practice answer to schedule your next review.</p>
        )}
      </div>
    </section>
  );
}
