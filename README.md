# Moed C

Moed C helps students follow their courses, credits and average.

- **Transcript import:** reads the PDF transcript, in English or Hebrew, shows what it found, and saves only what the student confirms. It replaces all the courses of the student. The file is read on our server, is not sent to any other service, and is not kept.
- **Averages:** academic average weighted by credits, average per semester, and the degree average. The share of Judaic Studies in it differs between students: it is read from the end of the transcript, or typed by the student, and kept in the browser.
- **Simulator:** type possible grades, such as a Moed B, and see the new average. Real grades do not change.
- **Goal:** shows the average needed in the remaining credits to reach a target.
- **Hebrew and English**, on phone and computer.
- **On the home screen:** the site can be added to a phone from Safari or Chrome, and opens like an app. It still needs a connection.

## How it is built

| Part | Folder | Tools | Hosted on |
| --- | --- | --- | --- |
| Site | `moed-c-frontend` | React, Vite, Tailwind CSS | Vercel |
| API | `moed-c-backend` | FastAPI, SQLAlchemy, pdfplumber | Vercel, under `/api` |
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

`vercel.json` puts the site and the API in one Vercel project, at one address, with [Vercel Services](https://vercel.com/docs/services) (in beta). They are always deployed together. Render is no longer used.

In the settings of the Vercel project:

1. **Root Directory:** the root of the repository, not `moed-c-frontend`. Otherwise `vercel.json` is ignored and there is no API.
2. **Environment variables**, for Production and Preview:
   - `DATABASE_URL`: in Supabase, Connect, "Transaction pooler" (port 6543). The direct address does not suit Vercel.
   - `JWKS_URL`: `https://YOUR-PROJECT.supabase.co/auth/v1/.well-known/jwks.json`
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`: already used by the site.
3. **Function region:** the region of the Supabase project, or the nearest one. Each request makes 4 or 5 exchanges between them.

In Supabase, add the site address to the allowed redirect URLs, so that the password reset link works. The `courses` table is unchanged. No migration is needed.

Try it first in a second Vercel project: changing the Root Directory of the current one, before this version is on `master`, would break its next deployment. The trial uses the same database as the real site if `DATABASE_URL` is the same. Once the real site works, delete the Render service.

The API stops when nobody uses it, and starts again at the next visit. The site calls it as soon as it opens, and meanwhile shows the last courses, kept in the browser until the student signs out.

Never commit a `.env` file or a real transcript.
