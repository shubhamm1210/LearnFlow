import { Link } from "react-router-dom";
import { library } from "../services/library";

export default function Home() {
  const signedIn = !!localStorage.getItem("token");
  const starter = library().find((c) => c._id === "starter");
  const next = starter.videos.find((v) => !v.completed);
  return (
    <main className="paper">
      <nav>
        <Link className="brand" to="/">
          Learn<span>Flow</span>
        </Link>
        <Link className="guest-nav" to="/library">
          Device library
        </Link>
        {signedIn ? (
          <>
            <Link to="/profile">Profile</Link>
            <Link className="inkbtn" to="/dashboard">
              Dashboard →
            </Link>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link className="inkbtn" to="/register">
              Sign up
            </Link>
          </>
        )}
      </nav>
      <section className="spread">
        <div>
          <p className="folio">YOUTUBE STUDY PLANNER</p>
          <h1>
            Pick up where
            <br />
            you <em>left off.</em>
          </h1>
          <p className="lede">
            Watch a YouTube course, write notes alongside the video and practise from memory. Search your
            lessons by meaning with on-device AI.
          </p>
          <Link className="primary-btn" to={signedIn ? "/dashboard" : "/register"}>
            {signedIn ? "My dashboard" : "Create free account"} <span>→</span>
          </Link>
          <Link className="try-now" to="/study/starter#practice">
            Try AI practice ↗
          </Link>
          <p className="caption">
            Sync notes and progress with an account, or <Link to="/library">continue as a guest</Link>.
          </p>
        </div>
        <Link className="book" to="/study/starter">
          <div className="binding">
            <span>STARTER COURSE &nbsp; / &nbsp; 01</span>
            <svg viewBox="0 0 400 180" aria-hidden="true">
              {Array.from({ length: 15 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="200"
                  cy="90"
                  rx="144"
                  ry="53"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  transform={"rotate(" + (i * 3 - 21) + " 200 90)"}
                />
              ))}
              <circle cx="256" cy="41" r="17" fill="#ffab69" />
            </svg>
            <h2>
              Essence of
              <br />
              linear algebra
            </h2>
            <p>3Blue1Brown · First six chapters</p>
          </div>
          <div className="bookmark">
            <span>{next ? "Next up · " + next.title : "All six complete · Review lessons"}</span> ↗
          </div>
        </Link>
      </section>
      <footer>
        <span>LearnFlow · Independent study tools</span>
        <a href="https://github.com/shubhamm1210/LearnFlow">Source on GitHub ↗</a>
      </footer>
    </main>
  );
}
