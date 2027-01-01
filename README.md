# LearnFlow · AI-powered course tracker

[Open the app](https://learnflow-study-planner.vercel.app/) · [Browse by topic](https://learnflow-study-planner.vercel.app/study/starter#sections) · [Try AI practice](https://learnflow-study-planner.vercel.app/study/starter#practice) · [Sign up](https://learnflow-study-planner.vercel.app/register) · [Log in](https://learnflow-study-planner.vercel.app/login)

I kept losing my place in long YouTube courses. A watch history tells me which videos I opened. I wanted to remember what I understood and which ideas I still needed to revisit.

LearnFlow puts a video player, a notebook and a recall exercise side by side. Import a public playlist into your account to keep notes and completion history across devices. You can also explore the first six chapters of [3Blue1Brown’s Essence of linear algebra](https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab) without an account.

## Follow a playlist by topic

Open the course outline and choose **Group with AI**. MiniLM compares video titles, then groups each lesson under the title that best represents its section. Filter to one section to see its videos and completion count. The original playlist order and multi-topic labels remain available. Similar titles can be misleading, especially when a series repeats a long prefix.

Select **Summary** on a video. The browser ranks short excerpts for relevance and variety. The source label tells you whether the text came from the public YouTube description, your saved note, the starter reference or a transcript you pasted. Only the pasted transcript option reflects the spoken content directly. The app does not download captions or analyse audio. For long inputs it samples up to 96 passages. When there is too little text it asks for a better source.

## Pick up the thread

- The embedded player saves your position in this browser. Bookmark a timestamp or insert it into a lesson note. Use **Save note** to sync a timestamped note in an account course.
- Practise retrieval with a missing-word quiz or compare a written answer to the reference. After revealing the reference, rate your recall. Difficult lessons return tomorrow. Confident reviews start at three days and double up to thirty.
- The dashboard shows the next unfinished video and upcoming reviews. Playback positions, bookmarks, review dates and the light or dark theme preference are device-local. AI sections last for the browser session. Summary excerpts last for the current course view.

## Try the AI in a minute

1. Open [the starter course](https://learnflow-study-planner.vercel.app/study/starter) and choose **AI search**. Ask “How much does a shape stretch or shrink in area?” In my browser test, *The determinant* came first even though the question never used its title.
2. Select **Practice**. Answer the question in your own words and compare your answer with a reference. The six starter lessons have hand-written prompts. For other lessons, generate a summary or save a note, then try to recall it from memory.
3. Mark a lesson complete and reload. The tracker prioritises the most recently played unfinished lesson. Download the study log for a text copy of saved notes and links.

### What the model does

The browser runs a [quantized MiniLM sentence encoder](https://huggingface.co/Xenova/all-MiniLM-L6-v2) with ONNX Runtime Web. The first AI action loads about 35 MB of model, tokenizer and runtime assets. The build script verifies the model files against pinned SHA-256 digests.

Search ranks lesson titles and note excerpts by cosine similarity. Practice splits a reference into passages and finds the closest one to the learner’s answer. The same words can carry opposite meanings, so the app shows the reference for review instead of awarding a correctness score. It does not transcribe videos or generate explanations. The model runs locally without a hosted inference key.

## What happens on import

The React client sends the playlist URL to an Express API on Render. The API validates the link, reads up to 500 playlist items from YouTube Data API v3 and tags each visible lesson by title. It caches up to 32 public playlists in memory for ten minutes. The first import after inactivity can take a minute.

Account notes and completion history live in MongoDB. The guest library saves them in browser storage. Clearing site data removes them. A second import of the same playlist opens the existing course and preserves the work. The weekly chart counts lessons marked complete by local calendar day. Watching a video does not automatically mark it complete.

Account requests use JWT authentication. Note updates check the course owner and lesson ID together. [Account availability](https://learnflow-47o0.onrender.com/api/status) is reported separately so a database outage does not stop playlist imports. Device notes do not sync to an account.

## Topic intelligence

Initial topic labels come from a deterministic, local title classifier. The optional AI sections use the sentence encoder separately. It does not make an AI request for every video. A title can map to multiple topics; titles with no taxonomy match fall back to `General`.

The taxonomy spans computer science, mathematics and science, competitive exams, business and marketing, medicine and health, languages, design, engineering, and personal development.

The classifier is rule-based. Its accuracy has not yet been evaluated against a manually labelled benchmark dataset, so this README does not claim an accuracy percentage.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JWT |
| Semantic search | MiniLM, ONNX Runtime Web, Hugging Face Tokenizers |
| External API | YouTube Data API v3 |

## Repository structure

```text
LearnFlow/
├── client/                 # React + Vite frontend
├── server/                 # Express API
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── tests/
│   └── utils/topicClassifier.js
├── docs/
└── README.md
```

## Local development

### Prerequisites

- Node.js LTS
- npm
- MongoDB for account routes only (local instance or Atlas)
- YouTube Data API v3 key

### Backend

```bash
git clone https://github.com/shubhamm1210/LearnFlow.git
cd LearnFlow/server
npm ci
```

Copy `.env.example` to `.env` and configure `MONGO_URI`, `JWT_SECRET`, `YOUTUBE_API_KEY`, `PORT`, and `CLIENT_URL`. Keep real credentials out of Git.

Start the API:

```bash
npm run dev
```

### Frontend

In a second terminal:

```bash
cd LearnFlow/client
npm ci
npm run dev
```

Set `VITE_API_URL` when the backend is running at a non-default address. The local default is `http://localhost:5000`.

## Tests

From the repository root, run the API and device-library checks without live credentials.

```bash
npm test --prefix server
npm run build --prefix client
node --test client/tests/library.test.js client/tests/semantic.test.js
npm run lint --prefix client
```

To measure accuracy on your own hand-labelled sample (recommended: 50–100 titles from varied playlists), prepare a JSON file with this structure:

```json
[
  {
    "title": "Binary Search in a Sorted Array",
    "expectedTopics": ["Binary Search", "Arrays"]
  }
]
```

Then run the evaluator:

```bash
cd server
node scripts/evaluateClassifier.js path/to/labelled-titles.json
```

It reports exact-match accuracy and micro-averaged precision, recall, and F1. The expected topics must be assigned by a human; the evaluator does not create ground truth.

## Deployment

The repository is a split frontend/backend app. **Do not deploy from the repository root**: there is no root-level `package.json`. Deploy the frontend and API as separate services.

### Backend — Render

A Render Blueprint is provided in `render.yaml`.

1. In Render, create a new Blueprint and select this repository.
2. Render should detect the Blueprint and configure the web service with `server` as its root directory.
3. Add the required secret values when prompted: `MONGO_URI`, `JWT_SECRET`, `YOUTUBE_API_KEY`, and `CLIENT_URL`.
4. Set `CLIENT_URL` to the exact deployed Vercel origin (no trailing slash). Keep secrets in Render's environment settings; never commit them.
5. After deployment, verify the service root responds with `{"success":true,"message":"LearnFlow API Running"}`.

The service listens on Render's injected `PORT` and starts only after MongoDB connects.

### Frontend — Vercel

1. Import the same repository into Vercel.
2. Set the project root directory to `client`.
3. Use `npm run build` as the build command and `dist` as the output directory.
4. Set `VITE_API_URL` to the Render service origin, for example `https://your-service.onrender.com` (do not append `/api`; the frontend adds it).
5. Deploy, then set the resulting Vercel origin as Render's `CLIENT_URL` and redeploy the backend if needed.

`client/vercel.json` provides the SPA fallback so direct navigation to client routes serves the React app.

## Author

**Shubham Kumar** · [GitHub](https://github.com/shubhamm1210) · [LinkedIn](https://www.linkedin.com/in/shubhamkumar1210/)
