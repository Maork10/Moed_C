# Working on Moed C

Read `README.md` for what the site does and how to run it.

## Rules

- Never hardcode or commit secrets, real transcripts or databases.
- Run `npm` in `moed-c-frontend` and Python in `moed-c-backend`.
- The API connects to the database directly, so Row Level Security does not protect its queries. Every query on `courses` must filter on the `user_id` returned by `get_user_id`.
- Request bodies go through the models in `schemas.py`, which refuse unknown fields. Do not accept a plain `dict`.
- A grade is stored as text: a number from 0 to 100, `B` for a pass, or empty when there is no grade yet. 0 is a real grade.
- Averages are computed only in `src/lib/grades.js`. The share of Judaic Studies in the degree average differs between students: never use a fixed one.
- Every text shown to the user is in `src/lib/i18n.js`, in both Hebrew and English. Use logical Tailwind classes (`ms-`, `me-`, `text-start`) so that both directions work.
- API calls go through `src/lib/api.js`. API routes are on `router` in `main.py`, because Vercel only sends it `/api/...`.
- Add a test for each change to grades, the import or access rules.

## Design

- The look is an exam notebook: squared paper, the student's highlighter, the teacher's red pen. Colors are named in `tailwind.config.js`.
- `marker` (highlighter) means something simulated, aimed at or excellent. `pen` (red) means a failure or an error. `lilac` is real grades on the dark ground.
- The C of the logo is also the average gauge (`Ring.jsx`). In `Skyline.jsx`, the width of a block is its credits and the height its grade.
- Animations must keep the content readable without them, and are off under `prefers-reduced-motion`.
