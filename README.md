# 🎓 Moed-C: The Ultimate Academic Manager

> **Are you a student? Do you find yourself recalculating your GPA after every single new grade? That's exactly why we created MOED-C!** 

Moed-C is a smart academic management system designed to bring order to the chaos of grades, credits, and GPAs—in a simple, secure, and automated way.

Instead of wrestling with clunky Excel spreadsheets or crunching numbers on a calculator after every exam, our system gives you an up-to-date snapshot of your academic status at any given moment.

---

## ✨ What can you do with MOED-C?

* 🔐 **Secure Personal Space:** Personal registration and login for every student (with a username and password). Your data is private and accessible only to you, from any device.
* 📄 **Smart AI Transcript Scanning:** Say goodbye to tedious typing! Simply upload your official transcript (in English) as a PDF file, and our system will parse it, extract the data, and populate all your courses automatically.
* 📊 **Real-Time GPA & Credits Calculation:** Every course added and every grade updated instantly recalculates your overall GPA and total academic credits on the screen.
* 🧮 **"Moed B" (Retake) Simulator:** Debating whether to retake an exam or drop a course? With a simple toggle button, you can include or exclude specific courses to see how they affect your overall GPA without actually deleting the data.
* ✍️ **Full Control:** Easily add courses manually, edit existing grades, or delete courses entirely.
* 📅 **Organized Dashboard:** The system visually organizes all your courses by academic years and semesters (Semester A, Semester B, and Semester Elul) for maximum clarity.

---

## 🤔 Why did we build this?

Student life is busy and stressful enough as it is. We noticed a lack of simple, user-friendly tools to help track degree progress. Most of us lose track of our earned credits or waste time on complicated GPA calculations (especially with varying course weights or "Pass/Fail" grades). 
Moed-C solves this exact pain point by making all your academic information accessible in one clean, fast, and unified dashboard.

---

## 🛠️ Tech Stack

This project is built on a modern and secure Client-Server architecture:

* **Frontend:** A fast, responsive UI built with **React** and **Vite**, featuring a clean design using **Tailwind CSS**.
* **Backend:** A robust **Python** server powered by **FastAPI** that handles the core logic, calculations, and AI-driven PDF parsing.
* **Database & Auth:** A **PostgreSQL** database managed via **Supabase**, which also provides advanced user authentication (with Row Level Security enabled for maximum data protection).
