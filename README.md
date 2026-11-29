# Scholr 🎓

> Learn. Build. Get Certified.

<<<<<<< HEAD
[![Run Tests](https://github.com/yashushakya/Schlor/actions/workflows/test.yml/badge.svg)](https://github.com/yashushakya/Schlor/actions/workflows/test.yml)
[![Status](https://img.shields.io/badge/status-live-success)](https://schlor.vercel.app)

=======

**[Live Demo](https://schlor.vercel.app)** ·
>>>>>>> 2358c88 (first commit)

---

## Overview

Schlor is a full-stack EdTech platform built on the MERN stack with three distinct user roles, OTP-verified signup, video course delivery, and auto-generated PDF certificates on course completion.

Not a tutorial clone — every architectural decision was made from scratch including RBAC middleware, Brevo HTTP API migration, on-demand Puppeteer PDF rendering, and a retrieval-augmented AI Q&A service for course content.

---

## Original Features

| Feature | Detail |
|---|---|
| 🔐 OTP Auth | Email verification via Brevo HTTP API |
| 🛡️ RBAC | Role guards at middleware level, not controller level |
| 📄 PDF Certificates | Auto-issued on 100% completion, rendered by Puppeteer |
| 🔍 Public Verification | Every certificate verifiable by unique ID |
| 📊 Analytics Dashboard | Enrollment + revenue charts via Recharts |
| ✅ Integration Tests | 19 tests across auth, courses, certificates |
| ✨ AI Course Description | Auto-generates course descriptions via Groq (GPT-OSS) based on title + tags |
| 🤖 Ask a Doubt | Students ask natural-language questions about a course and get answers grounded in the lecture videos (transcribed with Whisper, retrieved by embeddings). Enrolled students only |

---

## Role Matrix

| Action | Student | Instructor | Admin |
|---|---|---|---|
| Browse courses | ✅ | ✅ | ✅ |
| Enroll | ✅ | ❌ | ❌ |
| Ask a Doubt (AI Q&A) | ✅ | ❌ | ❌ |
| Create courses | ❌ | ✅ | ❌ |
| Manage categories | ❌ | ❌ | ✅ |
| Download certificate | ✅ | ❌ | ❌ |
| View analytics | ❌ | ✅ | ✅ |

---

## Tech Stack

`React` `Redux Toolkit` `Tailwind CSS` `Node.js` `Express` `MongoDB` `Mongoose` `JWT` `bcrypt` `Brevo` `Cloudinary` `Puppeteer` `Recharts` `Jest` `Supertest` `Groq (GPT-OSS + Whisper)` `Gemini Embeddings`

---

## Architecture

```
┌───────────┐   ┌────────────┐   ┌───────────┐
│  Student  │   │ Instructor │   │   Admin   │
└─────┬─────┘   └─────┬──────┘   └─────┬─────┘
      │               │                │
      └───────────────┼────────────────┘
                       ▼
           ┌───────────────────────┐
           │     React Frontend    │
           │   Tailwind + Redux    │
           └───────────┬───────────┘
                       │  REST API
                       ▼
           ┌───────────────────────┐
           │    Express Backend    │
           ├───────────────────────┤
           │  JWT Auth Middleware  │
           │  RBAC Role Guards     │
           │  PDF Generator        │
           │  Brevo Email Service  │
           └───────────┬───────────┘
                       │
          ┌────────────┼────────────────┐
          ▼            ▼                ▼
   ┌────────────┐ ┌──────────────┐ ┌───────────────────┐
   │  MongoDB   │ │  Cloudinary  │ │  Groq + Gemini APIs │
   │ (Database  │ │(Media Storage)│ │ (Whisper, GPT-OSS,  │
   │ + vectors) │ └──────────────┘ │  embeddings)        │
   └────────────┘                   └────────────────────┘
```

### Ask a Doubt (RAG over lecture videos)

When an instructor uploads a lecture, the server extracts the audio from Cloudinary, transcribes it with Groq Whisper and splits the transcript into timestamped chunks. Each chunk is embedded with the Gemini embedding API and stored in MongoDB (`TranscriptChunk`). When an enrolled student asks a question, the server checks enrollment, finds the closest chunks of that course by cosine similarity, and asks a Groq-hosted LLM (default `openai/gpt-oss-120b`) to answer using only those excerpts, citing lecture and timestamp. Transcription runs in a background queue; progress is tracked in `SubSection.transcriptStatus`.

Required server env vars: `GROQ_API_KEY`, `GEMINI_API_KEY`. Optional: `GROQ_WHISPER_MODEL`, `GROQ_CHAT_MODEL`, `GEMINI_EMBEDDING_MODEL`.

---

## API
<<<<<<< HEAD
=======



>>>>>>> 2358c88 (first commit)
```
POST   /api/v1/auth/sendotp                     → Send OTP
POST   /api/v1/auth/signup                      → Register
POST   /api/v1/auth/login                       → Login

GET    /api/v1/course/getAllCourses             → Public listing
POST   /api/v1/course/createCourse              → Instructor only
POST   /api/v1/course/generateDescription       → AI-generated description (Groq)

POST   /api/v1/course/askDoubt                  → Ask a question about a course (enrolled students / owner only)
POST   /api/v1/course/retryTranscript           → Re-run transcription for a lecture (course instructor)

GET    /api/v1/certificate/check/:courseId      → Check eligibility
GET    /api/v1/certificate/download/:courseId   → Download PDF
GET    /api/v1/certificate/verify/:id           → Public verify
```

---

## Tests

```bash
npm test
```

```
PASS  tests/auth.test.js
PASS  tests/course.test.js
PASS  tests/certificate.test.js

Tests: 19 passed, 19 total.
```
...

---

## Challenges Solved

**Brevo Migration** — Nodemailer SMTP failed silently in production. Switched to Brevo HTTP API for reliable OTP delivery with proper error handling.

**RBAC at middleware level** — Role verification happens before controllers run. Unauthorized requests never reach business logic.

**PDF on demand** — Certificates render in memory via Puppeteer on each request. Zero storage cost, always fresh.

**Test isolation** — All 19 tests run against `mongodb-memory-server`. No real data touched, clean state after every test.

**AI integration without lock-in** — Used Groq's OpenAI-compatible API for fast, free-tier LLM calls instead of hardcoding to one vendor's SDK, keeping the integration swappable.

**Grounded AI answers, not hallucinations** — "Ask a Doubt" doesn't just prompt an LLM blind. Lecture transcripts are chunked and embedded, and student questions are answered from the retrieved excerpts with timestamp citations, so responses stay grounded in what the instructor actually taught.

---

<<<<<<< HEAD
## Local Setup

```bash
git clone https://github.com/yashushakya/Schlor.git
cd Schlor/server && npm install && npm run dev
cd Schlor/client && npm install && npm start
```

---

## License

MIT © [Yashu Shakya](https://github.com/yashushakya2005)
=======



## License

MIT © [Abhay raj verma](https://github.com/Somyabhawsar45)
>>>>>>> 2358c88 (first commit)
