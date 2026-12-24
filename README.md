# StudyBuddy AI

StudyBuddy AI is a full-stack, educational LLM-powered chatbot built as a college engineering project. It talks to Google's **Gemini API**, streams answers in real time, remembers conversations, saves history and answers questions about uploaded PDF files.

## Features

- Real LLM chat (Gemini) with **streaming** responses, **Stop** button and typing indicator
- Context-aware conversations (the last 30 messages are sent to the model each turn)
- Multiple chats, sidebar history, **search**, rename, delete, **clear chat**
- **Regenerate** and **copy** a response; one-click copy on code blocks
- Markdown rendering (tables, lists) and **syntax-highlighted code**
- **PDF upload and document Q&A** (text extraction + keyword retrieval, see below)
- **Export** a conversation as Markdown or JSON
- Login and registration (hashed passwords, signed HTTP-only cookie)
- Dark / light mode, responsive layout, landing page
- Works for code help, explanations, maths, summaries, translation and general questions

## Requirements

- Windows 10/11 (macOS and Linux also work)
- **Node.js 20 LTS or 22 LTS** — download from <https://nodejs.org> (choose the "LTS" installer)
- A free Gemini API key — <https://aistudio.google.com/apikey>
- Internet connection (needed for `npm install` and for the AI itself)

## Setup on Windows (step by step)

1. **Extract the ZIP.** Right-click `IntelliBot-AI-Complete-Project.zip` → *Extract All…* → choose a simple folder such as `C:\Projects`. You will get `C:\Projects\IntelliBot-AI`.
2. **Open a terminal in the project folder.** Open the extracted folder in File Explorer, click the address bar, type `cmd` and press Enter. (Or in PowerShell: `cd C:\Projects\IntelliBot-AI`.)
3. **Check Node is installed:**
   ```
   node -v
   ```
   It should print `v20.x.x` or `v22.x.x`.
4. **Install dependencies** (takes a few minutes the first time):
   ```
   npm install
   ```
5. **Create your `.env` file** by copying the example:
   ```
   copy .env.example .env
   ```
6. **Edit `.env`** with Notepad (`notepad .env`) and set these values:

   | Variable | What to put |
   |---|---|
   | `GEMINI_API_KEY` | Your key from Google AI Studio, between the quotes. |
   | `GEMINI_MODEL` | Leave as `gemini-2.0-flash` (or another model your key can use). |
   | `DATABASE_URL` | Leave as `file:./dev.db`. |
   | `AUTH_SECRET` | Replace with any long random text (32+ characters). |

   Save the file. **Never share `.env` or upload it to GitHub.**
7. **Create the database:**
   ```
   npm run db:setup
   ```
   This creates `prisma\dev.db` using the migration in `prisma\migrations`.
8. **Start the app:**
   ```
   npm run dev
   ```
9. **Open the browser** at <http://localhost:3000>, click *Get started*, create an account and start chatting.

Stop the server with `Ctrl + C`. Next time you only need steps 2 and 8.

### Production mode (optional)

```
npm run build
npm run start
```

### Publish on Render

The repository includes a `render.yaml` Blueprint configured with a persistent disk for the SQLite database. This avoids losing user accounts and chats when the service restarts. The persistent disk requires a paid Render web service.

1. Put the contents of this project folder in a GitHub repository and push the files. Do **not** commit `.env`; it contains local secrets and is ignored by Git.
2. In Render, choose **New → Blueprint**, connect the GitHub repository, and deploy the `render.yaml` Blueprint.
3. When Render asks for `GEMINI_API_KEY`, enter your key from Google AI Studio. `AUTH_SECRET` is generated automatically by the Blueprint.
4. Wait for the deployment to finish, then open the `onrender.com` URL shown in the Render dashboard and share it with others.

The SQLite database is stored on the persistent disk at `/var/data/studybuddy.db`. Keep that disk attached to the service to retain registrations, chat history and uploaded-document text. Never publish your Gemini API key or `AUTH_SECRET` in GitHub or in a public message.

## Troubleshooting

| Problem | Fix |
|---|---|
| "The Gemini API key is not configured" | `GEMINI_API_KEY` is empty in `.env`. Add it and restart `npm run dev`. |
| "API key is invalid" | Re-copy the key from Google AI Studio; no spaces or extra quotes. |
| "rate limit was reached" | Free tier limits apply. Wait a minute, or try the `gemini-2.0-flash-lite` model. |
| "model was not found" | Change `GEMINI_MODEL` in `.env` to a model listed in AI Studio. |
| `npm` is not recognized | Reinstall Node.js, then open a **new** terminal window. |
| Port 3000 busy | `npm run dev -- -p 3001`, then open <http://localhost:3001>. |
| Database errors after editing the schema | Delete `prisma\dev.db` and run `npm run db:setup` again. |
| Changes to `.env` are ignored | Stop the server (`Ctrl + C`) and start it again. |
| "No selectable text" on a PDF | The PDF is a scanned image. Use a PDF with real text. |

## Architecture

```
Browser (React / Next.js pages, Tailwind)
   │  fetch / streaming
   ▼
Next.js API routes (app/api/*)  ── auth (JWT cookie) ── validation (zod)
   │                       │
   │                       └── Gemini REST API (server side only, key from .env)
   ▼
Prisma ORM  ──►  SQLite file (prisma/dev.db)
```

- **Frontend:** `app/` pages and `components/` (`ChatApp` holds the chat state; `Markdown` renders answers).
- **Backend:** route handlers in `app/api/`, shared logic in `lib/` (`gemini.ts` streaming client, `rag.ts` retrieval, `pdf.ts` text extraction, `auth.ts` sessions).
- **Security:** the API key lives only in server-side environment variables. Every API route (except register/login) calls `requireUser()`, and every conversation/document query is scoped to the logged-in user's id.

### How PDF question answering works

1. The PDF is uploaded to `POST /api/conversations/:id/documents` and its text is extracted with `pdf-parse`.
2. Text is cut into overlapping chunks (~1200 characters) and stored in `DocumentChunk`.
3. When you ask a question, chunks from the conversation's PDFs are ranked with **BM25 keyword scoring** and the best 6 are added to the system prompt as excerpts.
4. Gemini answers using those excerpts, so even long documents fit in the model's context window.

This is lightweight retrieval (no embeddings), which keeps it free and simple. Very vague questions fall back to the opening chunks of the document.

### Technology choices

| Technology | Why |
|---|---|
| Next.js 14 + React 18 + TypeScript | One project for pages and API; typed, popular, beginner friendly |
| Tailwind CSS | Fast, consistent styling and dark mode |
| Prisma 6 + SQLite (libSQL driver) | Typed database access with zero database server to install |
| Gemini API | Free tier, streaming support |
| jose + bcryptjs | Signed session tokens and salted password hashing |
| zod | Input validation |
| react-markdown + highlight.js | Safe Markdown rendering and code highlighting |
| pdf-parse | PDF text extraction |
| lucide-react | Icons |

## Database

Defined in `prisma/schema.prisma`; the SQL migration is in `prisma/migrations/`.

| Table | Purpose | Key fields |
|---|---|---|
| `User` | Accounts | `email` (unique), `passwordHash` |
| `Conversation` | A chat | `title`, `userId`, `updatedAt` |
| `Message` | Chat messages | `conversationId`, `role` (`user`/`assistant`), `content` |
| `Document` | Uploaded PDF | `fileName`, `pageCount`, `conversationId` |
| `DocumentChunk` | Searchable text pieces of a PDF | `documentId`, `idx`, `text` |

Deleting a user, conversation or document removes everything linked to it (cascade).

To browse the data: `npx prisma studio`.

## API documentation

All endpoints return JSON `{ "error": "..." }` with a suitable HTTP status on failure. Except register and login, every endpoint needs the session cookie set at login (401 otherwise).

| Method & path | Body / query | Description |
|---|---|---|
| `POST /api/auth/register` | `{name, email, password}` | Create account and log in (201) |
| `POST /api/auth/login` | `{email, password}` | Log in |
| `POST /api/auth/logout` | – | Clear session |
| `GET /api/auth/me` | – | Current user |
| `GET /api/conversations` | `?q=text` | List conversations; `q` searches titles and messages |
| `POST /api/conversations` | – | Create an empty conversation |
| `GET /api/conversations/:id` | – | Conversation with messages and documents |
| `PATCH /api/conversations/:id` | `{title}` | Rename |
| `DELETE /api/conversations/:id` | – | Delete |
| `DELETE /api/conversations/:id/messages` | – | Clear chat (keeps PDFs) |
| `POST /api/conversations/:id/documents` | multipart `file` (PDF, ≤10 MB) | Upload PDF (max 5 per chat) |
| `DELETE /api/documents/:id` | – | Remove a PDF |
| `GET /api/conversations/:id/export` | `?format=md` or `json` | Download the conversation |
| `POST /api/chat` | `{conversationId, message}` or `{conversationId, regenerate:true}` | Streams the reply as `text/plain`; the finished reply is saved |

Error codes you may see from `/api/chat`: `400` invalid input, `401` not logged in, `404` conversation not found, `429` Gemini rate limit, `502` network / provider failure, `503` API key missing or invalid.

## Project structure

```
IntelliBot-AI/
├─ app/            pages (landing, login, register, chat) and API routes
├─ components/     UI components
├─ lib/            database, auth, Gemini client, PDF + retrieval helpers
├─ prisma/         schema.prisma and migrations
├─ public/         static files
├─ .env.example    configuration template
├─ project-report.md
└─ README.md
```

## Limitations

- Scanned (image-only) PDFs are not supported because there is no OCR.
- Retrieval uses keywords, not meaning, so a question phrased very differently from the document text may miss the right passage.
- Free-tier Gemini keys have rate limits and Google may use free-tier prompts to improve its products — do not paste private data.
- Sessions use HTTP-only cookies; when deploying publicly, serve over HTTPS and use a strong `AUTH_SECRET`.

## Future enhancements

- Embedding-based (semantic) retrieval and OCR for scanned PDFs
- Image input and voice input
- Edit-and-resend of earlier messages, message branching
- Password reset by email, OAuth (Google) login
- Per-user usage limits and an admin dashboard
- Switchable models and providers (OpenAI, Claude, local models)
- Deployment to a cloud host with PostgreSQL
