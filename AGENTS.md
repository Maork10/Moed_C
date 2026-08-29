# AI Agent Context: Moed-C (Academic Manager)

## 📌 Project Overview
Moed-C is a full-stack academic management web application designed for university students. It tracks courses, grades, and academic credits, calculates GPAs in real-time, and allows users to simulate retakes (Moed B) by toggling courses on/off. It also features an AI-powered PDF parsing tool to automatically extract grades from official university transcripts.

## 🛠️ Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, `react-spinners` (for UI loading states).
- **Backend:** Python 3.14, FastAPI, Uvicorn, SQLAlchemy, `pdfplumber`, Groq API (for AI parsing).
- **Database & Auth:** PostgreSQL hosted on Supabase, Supabase Auth (JWT), Row Level Security (RLS) enabled.
- **Hosting/Deployment:** Frontend on Vercel, Backend on Render.

## 📁 Project Structure
The repository contains two main root directories:
1. `/moed-c-frontend/` - Contains the Vite/React application, `package.json`, and Tailwind configurations.
2. `/moed-c-backend/` - Contains the FastAPI application, `main.py`, database models, and `requirements.txt`.

## ✅ Core Features Implemented
1. **User Authentication:** Fully integrated with Supabase Auth. Users must log in to view or modify their data.
2. **Row Level Security (RLS):** Enabled on the `public.courses` table. All backend queries are securely filtered using the user's JWT.
3. **Frontend-Backend Communication:** Protected routes. The frontend explicitly sends `Authorization: Bearer <session.access_token>` in the headers of all `fetch` requests.
4. **Smart Transcript Parsing:** Users can upload a PDF transcript. The frontend sends it via `FormData` to the FastAPI backend, which extracts text and uses the Groq API to parse the courses into the database.
5. **Interactive Dashboard:** Real-time GPA and credits calculation, organized by academic years and semesters (Fall, Spring, Summer/Elul).

## 🤖 Agent Rules & Coding Conventions

When writing or modifying code for this project, you MUST adhere to the following rules:

### General
- **Do not break existing functionality.** Always review the imports and existing state variables before adding new code.
- **Environment Variables:** Never hardcode secrets. Use `import.meta.env` in the frontend and `os.getenv()` in the backend. 
- **Monorepo Awareness:** Always execute `npm` commands inside `/moed-c-frontend/` and `pip`/Python commands inside `/moed-c-backend/`.

### Frontend (React/Tailwind)
- Use functional components and React Hooks (`useState`, `useEffect`).
- Style exclusively with Tailwind CSS. Maintain the existing color palette (e.g., `bg-moed-indigo`, `bg-moed-green`, `bg-moed-lavender`).
- For loading states, use the `BeatLoader` from `react-spinners`.
- Ensure API calls always include the auth header using the `getAuthHeaders()` helper function.

### Backend (FastAPI/Python 3.14)
- Ensure all new dependencies are added to `/moed-c-backend/requirements.txt`.
- Maintain strict JWT validation using `pyjwt` and the Supabase JWKS URL before executing database transactions.
- Keep the endpoints modular. Return appropriate HTTP status codes (e.g., 401 for unauthorized, 500 for server errors).
- All database operations must respect the authenticated user's ID to comply with Supabase RLS policies.