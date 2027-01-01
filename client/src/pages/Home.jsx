import { Link } from "react-router-dom";
import { library } from "../services/library";

export default function Home() {
  const starter = library().find(c => c._id === "starter");
  const next = starter.videos.find(v => !v.completed);
  return <main className="paper">
    <nav><Link className="brand" to="/">Learn<span>Flow</span></Link>
      <Link to="/library">My library ↗</Link>
      <a href="https://github.com/shubhamm1210/LearnFlow">GitHub</a>
    </nav>
    <section className="spread">
      <div>
        <p className="folio">YOUTUBE STUDY PLANNER</p>
        <h1>Pick up where<br/>you <em>left off.</em></h1>
        <p className="lede">Turn a playlist into a study plan. Keep notes beside each lesson, track what you finish and find the next video in seconds.</p>
        <Link className="primary-btn" to="/library#import">Add a playlist <span>→</span></Link>
        <p className="caption">No sign-up needed. Saved in this browser.</p>
      </div>
      <Link className="book" to="/study/starter">
        <div className="binding">
          <span>STARTER COURSE &nbsp; / &nbsp; 01</span>
          <svg viewBox="0 0 400 180" aria-hidden="true">
            {Array.from({length:15}, (_, i) => <ellipse key={i} cx="200" cy="90" rx="144" ry="53"
              fill="none" stroke="currentColor" strokeWidth="1.6" transform={"rotate("+(i*3-21)+" 200 90)"}/>)}
            <circle cx="256" cy="41" r="17" fill="#ffab69"/>
          </svg>
          <h2>Essence of<br/>linear algebra</h2>
          <p>3Blue1Brown · First six chapters</p>
        </div>
        <div className="bookmark"><span>{next ? "Next up · " + next.title : "All six complete · Review lessons"}</span> ↗</div>
      </Link>
    </section>
    <footer><span>LearnFlow · Independent study tools</span><Link to="/login">Account sync ↗</Link></footer>
  </main>;
}
