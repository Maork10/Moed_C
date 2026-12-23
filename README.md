# Moed C

Moed C helps students follow their courses, credits and average.

- **Transcript import:** reads the English PDF transcript, shows what it found, and saves only what the student confirms. The file is read on our server, is not sent to any other service, and is not kept.
- **Averages:** academic average weighted by credits, average per semester, and the degree average (80% academic, 20% Judaic Studies).
- **Simulator:** type possible grades, such as a Moed B, and see the new average. Real grades do not change.
- **Goal:** shows the average needed in the remaining credits to reach a target.
- **Hebrew and English**, on phone and computer.

## How it is built

| Part | Folder | Tools | Hosted on |
| --- | --- | --- | --- |
| Site | `moed-c-frontend` | React, Vite, Tailwind CSS | Vercel |
| API | `moed-c-backend` | FastAPI, SQLAlchemy, pdfplumber | Render |
| Accounts and data | | Supabase (Auth and PostgreSQL) | Supabase |

## Run it locally

Copy `.env.example` to `.env` in both folders and fill in the values.

```bash
cd moed-c-backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn main:app --reload
```

```bash
cd moed-c-frontend
npm install
npm run dev
```

On Windows, once both `.env` files exist, `lancer.cmd` installs what is missing, starts both and opens the site.

## Tests

`pytest` in `moed-c-backend`, and `npm test` and `npm run lint` in `moed-c-frontend`.

## Putting it online

Deploy the API and the site together: the old site cannot import transcripts with the new API, and the reverse.

- Render: `DATABASE_URL`, `JWKS_URL`, and `ALLOWED_ORIGINS` if the site address is not `https://moed-c.vercel.app`. `GROQ_API_KEY` is no longer used.
- Supabase: add the site address to the allowed redirect URLs, so that the password reset link works.
- The `courses` table is unchanged. No migration is needed.

Never commit a `.env` file or a real transcript.
