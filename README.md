# LearnFlow

[Open LearnFlow](https://learnflow-study-planner.vercel.app/) · [Try the starter course](https://learnflow-study-planner.vercel.app/study/starter) · [Import a playlist](https://learnflow-study-planner.vercel.app/library#import)

I wanted a way to come back to a long YouTube course after a few days away and answer two questions. Which lesson was I on? What did I want to remember from the last one?

LearnFlow turns a public playlist into a checklist with notes, topic filters and a link to the first unfinished lesson. The starter course covers the first six chapters of [3Blue1Brown’s Essence of linear algebra](https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab). Videos open on YouTube.

## Try it in a minute

1. Open the starter course, expand **Add a note** under Vectors and write a reminder.
2. Mark that lesson complete. The next link moves to linear combinations. Reload the page to check that your note and progress survived.
3. Select **Download study log** for a text copy of your notes, lesson links and completion history.

## What happens on import

The React client sends the playlist URL to an Express API on Render. The API validates the link, reads up to 500 playlist items from YouTube Data API v3 and tags each visible lesson by title. It caches up to 32 public playlists in memory for ten minutes. The first import after inactivity can take a minute.

The default library saves progress and notes in browser storage. Clearing site data removes them. A second import of the same playlist opens the existing course and preserves the work. The weekly chart counts lessons marked complete by local calendar day. Watching a video does not automatically mark it complete.

The optional account routes use JWT and MongoDB. [Account availability](https://learnflow-47o0.onrender.com/api/status) is reported separately so a database outage does not stop playlist imports. Device notes do not sync to an account.

## Topic intelligence

LearnFlow uses a deterministic, local title classifier. It does not make an AI request for every video. A title can map to multiple topics; titles with no taxonomy match fall back to `General`.

The taxonomy spans computer science, mathematics and science, competitive exams, business and marketing, medicine and health, languages, design, engineering, and personal development.

The classifier is rule-based. Its accuracy has not yet been evaluated against a manually labelled benchmark dataset, so this README does not claim an accuracy percentage.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JWT |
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
node --test client/tests/library.test.js
npm run lint --prefix client
npm run build --prefix client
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
