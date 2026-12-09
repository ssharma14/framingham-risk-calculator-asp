# Framingham Risk Calculator

Works out a patient's 10-year risk of cardiovascular disease using the Framingham risk score, then uses an LLM to write a short, plain-English report about the result.

I first built this in 2018 as an ASP.NET Web Forms page where all the maths ran in browser JavaScript. That version is kept in [`legacy/`](legacy/). This is a rebuild with the scoring moved into C#, an ASP.NET Core API, and a React + TypeScript front end.

Note: this is a learning project, not a medical tool. Don't use it to make health decisions.

## What it does

You enter age, sex, systolic blood pressure (and whether it's treated), total cholesterol, HDL, smoking and diabetes. The API scores it using the Framingham point tables and returns:

- total points
- 10-year risk as a percentage
- "heart age"
- a risk level: Low (under 10%), Moderate (10 to 20%) or High (20% and up)

Each result is saved, and the page shows your recent assessments. History is tied to a random session id stored in your browser, so you only see your own results. No names are stored.

## The AI report

After calculating, you can click "Explain my result". The API sends the inputs and the computed score, risk %, heart age and risk level to an LLM. The LLM writes a short summary and a few lifestyle suggestions that fit that result. Someone at High risk with high blood pressure gets different advice from someone at Low risk who smokes.

A few things I was careful about:

- The LLM never calculates the risk. The C# code does the scoring, and the model only explains the number it's given.
- The system prompt tells it not to diagnose or prescribe, and to point people to a doctor.
- The API key stays on the server. The browser only talks to my API.
- It works with any OpenAI-compatible API. I use Groq because it has a free tier.
- If no key is set or the call fails, `FallbackExplainer` builds a simpler report itself. It states the risk and heart age, and picks tips from rules (smoker, blood pressure 140 or over, cholesterol over 5.2), so the button always returns something.
- The explain endpoint is rate limited.

The code is in `src/FraminghamRisk.Api/Ai/`.

## How it's put together

| Part | Folder | Notes |
| --- | --- | --- |
| Scoring | `src/FraminghamRisk.Domain` | Plain C#, no framework code, covered by xUnit tests |
| API | `src/FraminghamRisk.Api` | ASP.NET Core (.NET 10) minimal API, validation, rate limiting, EF Core + SQLite, the AI explainers |
| Front end | `web/` | React 19 + TypeScript, built with Vite, styled with Tailwind |
| Tests | `tests/FraminghamRisk.Domain.Tests` | Score brackets, male/female tables, edge cases, bad input |

The front end also has a copy of the scoring, so the calculator still works if the API is down.

Hosting: the API runs in Docker on Render (`render.yaml`), and the front end is on Firebase Hosting. GitHub Actions builds and tests both on every push. See [DEPLOY.md](DEPLOY.md).

## Running it locally

You need the .NET 10 SDK and Node.js 20+.

Start the API:

```bash
dotnet run --project src/FraminghamRisk.Api --urls http://localhost:5095
```

In another terminal, start the front end:

```bash
cd web
npm install
npm run dev
```

Vite proxies `/api` to port 5095, so you don't need any CORS setup locally. The SQLite database is created on first run.

To get real LLM reports instead of the fallback, get a free key from [console.groq.com](https://console.groq.com) and pass it in:

```bash
Llm__ApiKey=your_key dotnet run --project src/FraminghamRisk.Api --urls http://localhost:5095
```

Run the tests with `dotnet test`.

## API

| Method | Route | What it does |
| --- | --- | --- |
| `POST` | `/api/assessments` | Calculates and saves a result |
| `GET` | `/api/assessments` | Your recent results (uses the `X-Session-Id` header) |
| `POST` | `/api/assessments/explain` | Returns the AI report: `{ summary, suggestions, source }` |

Example:

```bash
curl -s -X POST http://localhost:5095/api/assessments -H "Content-Type: application/json" -d '{"age":50,"sex":"male","bpTreated":false,"systolicBp":130,"totalCholesterol":6.0,"hdl":1.0,"smoker":false,"diabetic":false}'
# {"totalPoints":12,"riskPercent":"13.3","heartAge":"60","level":"Moderate"}
```
