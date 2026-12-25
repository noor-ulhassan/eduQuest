# EduQuest

EduQuest is a computer science education platform featuring interactive coding environments, competitive programming modes, and AI-assisted learning tools.

## Key Features

### Interactive Coding Playgrounds
- JavaScript, Python and C++ problems run on a self-hosted Piston code runner
- HTML, CSS and React problems run live in the browser
- Progressive difficulty challenges with hints and per-problem discussions
- Code solutions are re-checked on the server before XP is awarded

### Competitive Programming
- Real-time multiplayer rooms over Socket.io
- Game modes: Classic, Duel, Team, Survival, Blitz, Practice
- Question types: Classic, Scenario, Debug Detective, Production Outage, Visual Interactive
- AI-generated questions for any topic
- Solo and Practice matches are unranked (no XP or wins)

### AI-Assisted Learning
- Structured course generation from a topic (admins)
- PDF upload with chat, explanations and quiz generation (RAG on MongoDB Atlas Vector Search)
- Course mentor chat and flashcards

### Social and Gamification
- XP, levels and ranks (Bronze → Grandmaster), with a daily XP goal
- Streaks in the student's own timezone, with shields and repair
- Rotating daily and weekly quests, more than 50 achievement badges, and gems to spend
- Weekly divisions with promotion and demotion, plus five leaderboards
- Discussion forums

## System Architecture

- **Frontend**: React 19, Vite, Tailwind CSS, Radix UI, Redux Toolkit, TanStack Query, Monaco Editor, Socket.io client
- **Backend**: Node.js, Express 5, MongoDB (Mongoose), Socket.io, JWT (httpOnly cookie)
- **External services**: Google Gemini (Groq fallback), Cloudinary, Piston code runner, Google OAuth

## Prerequisites

- Node.js 18 or higher (CI uses Node 22)
- MongoDB Atlas cluster (local MongoDB works for everything except document search)
- Google Gemini API key
- Docker, for the Piston code runner

## Installation

```bash
git clone <repository-url>
cd eduQuest

cd client && npm install
cd ../server && npm install
```

The server has an `.npmrc` with `legacy-peer-deps=true`; without it, LangChain's optional peer dependencies make `npm install` fail.

## Configuration

Copy the example env files and fill them in:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Every variable is documented in [server/.env.example](server/.env.example) and [client/.env.example](client/.env.example). The important ones:

| Variable | Where | Notes |
|---|---|---|
| `PORT` | server | Defaults to `8080` in the examples |
| `MONGO_URI` | server | Atlas URI; document search needs a vector index named `vector_index` on `document_chunks` |
| `JWT_SECRET` | server | Long random string |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | server | Groq is used when Gemini is rate limited |
| `ADMIN_SECRET_KEY` | server | Needed to create admins through the hidden passcode field; unset means no one can |
| `PISTON_URL` | server | Defaults to `http://localhost:2000/api/v2/execute` |
| `TRUST_PROXY` | server | Set to `1` when deployed behind a reverse proxy |
| `VITE_API_URL` | client | Full API base, e.g. `http://localhost:8080/api/v1` |
| `VITE_GOOGLE_CLIENT_ID` | client | Same client ID as the server |

`VITE_*` values end up in the browser bundle, so never put secrets in `client/.env`.

### Code runner

JavaScript, Python and C++ problems (and playground "Run") need a self-hosted [Piston](https://github.com/engineer-man/piston) instance on port 2000 with the runtimes listed in [server/utils/pistonRunner.js](server/utils/pistonRunner.js). Follow Piston's README to start the API container and install those runtimes. Without it, running code and saving progress on code problems will fail; HTML, CSS and React problems still work.

## Running the Application

```bash
# Backend (http://localhost:8080)
cd server
npm run dev

# Frontend (http://localhost:5173), in a second terminal
cd client
npm run dev
```

For production, run the server with `npm start` and serve the client's `npm run build` output (`client/dist`).

## API Structure

All routes are under `/api/v1`:

- `/auth` – register, login, Google OAuth, logout
- `/user` – profile, avatar/banner upload, analytics
- `/playground`, `/curriculum`, `/code` – coding problems, progress, code execution
- `/ai`, `/chapters` – course generation, enrollment, chapter progress, document chat/quiz
- `/documents`, `/quiz-attempts` – PDF upload and quiz history
- `/competition` – room info and stats (gameplay itself runs over Socket.io)
- `/gamification` – dashboard overview, achievements, activity, history, division, shop, settings
- `/leaderboard`, `/quests`, `/suggestions`, `/discussions`, `/skills`

## Gamification

All rules live in `server/gamification/`, and everything that earns XP goes through one function:

```js
const { rewards, user } = await recordActivity(userId, { type: "solve", baseXP: 20, /* ... */ }, { key: "solve:python:p1" });
```

It pays XP and gems, extends the streak, checks the daily goal, badges and level, moves quests and the weekly division, and returns everything that changed. The client passes that straight to `celebrate()`. With a `key`, the same activity can never pay twice.

| To change... | Edit |
|---|---|
| XP amounts, gem rewards, prices, daily goals | `economy.js` |
| Badges and their thresholds | `achievements.js` |
| Quests | `quests.js` |
| Division names, group size, promotion rules | `divisions.js` |
| Streak and shield rules | `streak.js` |

Every XP and gem change is a row in the `ledgerentries` collection. There are no scheduled jobs: quests roll over and finished weeks are settled the next time a player shows up. Accounts created before this version are filled in from their real history the first time they sign in.

## Testing

```bash
cd client
npm run lint
npx vitest run

cd ../server
npm test
```

The gamification integration tests need a MongoDB server and are skipped without one. They create and drop their own database:

```bash
TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test                 # macOS / Linux
$env:TEST_MONGO_URI="mongodb://127.0.0.1:27017"; npm test         # PowerShell
```

CI (`.github/workflows/ci.yml`) runs client lint, tests and build plus server tests on every pull request.

## License

This project is licensed under the ISC License. See the LICENSE file for details.
