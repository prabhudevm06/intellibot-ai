# IntelliBot AI — An LLM-Powered Conversational Assistant

**A Project Report**
Submitted in partial fulfilment of the requirements of the degree of Bachelor of Engineering (Computer Science and Engineering)

*Student name:* ____________________  *USN:* ____________________
*Guide:* ____________________  *Institution:* ____________________  *Academic year:* ____________

---

## 1. Abstract

Large Language Models (LLMs) have made it possible for software to understand questions written in everyday language and answer them with explanations, code and summaries. This project presents **IntelliBot AI**, a web-based chatbot that uses Google's Gemini LLM through its public API. The system lets registered users hold multiple, persistent, context-aware conversations; receive answers that stream onto the screen as they are generated; and upload PDF documents and ask questions about their content. The application is built with Next.js, React, TypeScript, Tailwind CSS, Prisma and SQLite. A retrieval layer based on BM25 keyword ranking selects the relevant parts of an uploaded document so that only useful text is sent to the model. The report describes the problem, the design, the modules and the testing of the system, and lists its limitations and future scope.

## 2. Introduction

Students and professionals increasingly look for answers through conversational tools instead of search engines. A chatbot that can explain a concept, solve a maths problem, debug a program, translate a sentence and summarize a document saves time and supports self-paced learning. Earlier chatbots depended on hand-written rules and could answer only a narrow set of questions. LLMs, trained on very large text collections, can respond flexibly to almost any topic.

IntelliBot AI packages this capability into a complete, secure and easy-to-use web application. It adds the features a real product needs around the model: user accounts, saved history, search, export, document upload, error handling and a polished interface with dark and light themes.

## 3. Problem Statement

Using an LLM directly through a raw API or a generic website has several drawbacks for a learner:

1. There is no private, persistent history that the learner owns and can search.
2. Answers to questions about the learner's own notes or papers are not grounded in those documents.
3. Raw APIs require programming effort and expose secret keys if used incorrectly in the browser.
4. Failure cases (rate limits, invalid keys, network loss) are often shown as unclear technical messages.

The problem is to design and implement a secure, full-stack chatbot that overcomes these drawbacks using a real LLM, while remaining simple enough to run on a student's own computer.

## 4. Objectives

- Build a working chatbot that uses a real LLM to generate every response.
- Maintain conversation context so follow-up questions are understood.
- Stream responses in real time and allow the user to stop generation.
- Store users, conversations, messages and uploaded documents in a relational database.
- Support document question answering on PDF files using retrieval.
- Provide authentication and make sure users can only access their own data.
- Keep API keys on the server and handle errors with understandable messages.
- Offer a modern, responsive interface with Markdown, code highlighting and dark/light modes.
- Provide documentation so that a beginner can install and run the project on Windows.

## 5. Existing System

Existing options include public AI chat websites, raw LLM APIs, and rule-based or FAQ chatbots.

| System | Strengths | Weaknesses for this use case |
|---|---|---|
| Rule-based chatbots | Predictable, cheap | Cannot handle open questions; need manual rules |
| Public AI websites | Powerful, polished | Not customizable; data stored by a third party; cannot be shown as own work or extended |
| Raw LLM API calls | Flexible | No interface, history, accounts or document handling |
| Search engines | Wide coverage | Return links, not direct explanations; no memory of the conversation |

## 6. Proposed System

IntelliBot AI is a three-layer web application:

1. **Presentation layer** — React pages built with Next.js and styled with Tailwind CSS.
2. **Application layer** — Next.js API routes that validate input, authenticate users, call the LLM and process PDFs.
3. **Data layer** — a SQLite database accessed through the Prisma ORM.

Main characteristics:

- The browser never sees the Gemini API key; all LLM calls are made by the server.
- Replies are streamed to the browser as text chunks and are saved to the database when complete (or when the user stops them).
- The last 30 messages of the conversation are sent with each request so the model remembers earlier turns.
- For uploaded PDFs, the server extracts text, splits it into overlapping chunks, ranks chunks against the user's question with BM25 and adds the best excerpts to the model instructions.
- Passwords are hashed with bcrypt; sessions are signed JWTs in HTTP-only cookies; every database query is restricted to the logged-in user.

## 7. System Architecture

```
┌──────────────────────────────┐
│           Browser            │
│  Landing · Login · Chat UI   │
└──────────────┬───────────────┘
               │ HTTPS/JSON, streamed text
┌──────────────▼───────────────┐        ┌────────────────────┐
│     Next.js API routes       │───────►│   Gemini LLM API   │
│ auth · conversations · chat  │ stream │ (server side only) │
│ documents · export           │◄───────│                    │
└───────┬───────────────┬──────┘        └────────────────────┘
        │ Prisma ORM    │ pdf-parse + BM25 retrieval
┌───────▼───────┐ ┌─────▼─────────┐
│ SQLite database│ │ Document chunks│
└───────────────┘ └───────────────┘
```

**Chat request flow**

1. The user types a message; the browser calls `POST /api/chat`.
2. The server checks the session cookie and that the conversation belongs to the user.
3. The user message is stored; recent messages are loaded; relevant PDF excerpts are retrieved.
4. The server sends the history and excerpts to Gemini and receives a stream of tokens.
5. Tokens are forwarded to the browser immediately and the full reply is stored at the end.

**Entity relationship summary**

- User (1) — (N) Conversation
- Conversation (1) — (N) Message
- Conversation (1) — (N) Document
- Document (1) — (N) DocumentChunk

## 8. Modules

1. **Authentication module** — registration, login, logout, session verification, password hashing, route protection.
2. **Conversation management module** — create, list, rename, delete, clear, search and export conversations.
3. **Chat and LLM module** — builds the prompt, calls Gemini, streams the response, handles rate limits, invalid keys and network errors, and supports regeneration.
4. **Document module** — PDF validation, text extraction, chunking and storage; removal of documents.
5. **Retrieval module** — tokenizes text, scores chunks with BM25 and returns the best excerpts.
6. **User interface module** — landing page, authentication forms, sidebar, message bubbles, Markdown and code rendering, copy and regenerate controls, theme switch, responsive layout.
7. **Validation and error-handling module** — zod schemas and a common error handler returning clear messages and proper HTTP status codes.

## 9. Technologies Used

| Area | Technology |
|---|---|
| Language | TypeScript |
| Frontend | Next.js 14 (App Router), React 18, Tailwind CSS, lucide-react icons |
| Backend | Next.js API route handlers (Node.js runtime) |
| LLM | Google Gemini API (streaming `streamGenerateContent`) |
| Database / ORM | SQLite with Prisma 6 (libSQL driver adapter) |
| Security | bcryptjs, jose (JWT), HTTP-only cookies, zod validation |
| Document processing | pdf-parse, custom chunking and BM25 ranking |
| Rendering | react-markdown, remark-gfm, rehype-highlight (highlight.js) |
| Tooling | ESLint, TypeScript compiler, npm |

## 10. Testing

The following checks were carried out on the finished project:

| Area | Test | Result |
|---|---|---|
| Code quality | TypeScript type check (`tsc --noEmit`) | Passed |
| Code quality | ESLint (`next lint`) | No warnings or errors |
| Build | Production build (`next build`) | Succeeded |
| Database | Tables created from the migration; users, conversations, messages, documents and chunks written and read | Passed |
| Authentication | Register, duplicate email, wrong password, login, logout, access without login, access to another user's conversation | Behaved correctly (400/409/401/404) |
| Validation | Short name, invalid email, empty message | Rejected with clear messages |
| Chat | Streaming reply, history saved, follow-up received 3 turns of context, regenerate replaced the last reply | Passed |
| Conversations | Search hit and miss, rename, clear chat, delete, export Markdown and JSON | Passed |
| PDF | Upload valid PDF, reject non-PDF, reject fake `.pdf`, reject corrupt PDF, excerpts reached the model, delete PDF | Passed |
| Error handling | Missing API key (503), invalid key (503), rate limit (429), unreachable provider (502) | Clear messages shown |

**Note on testing the LLM connection.** The automated tests ran the server against a local program that speaks Gemini's streaming protocol, because a real API key is personal to each user. The request format and response parsing follow Google's documented REST interface; a live test with a real key must be performed by the user during the demonstration (see README). The user interface was verified to compile and pre-render, and should be checked visually in a browser.

## 11. Advantages

- Uses a real LLM, so it can answer a very wide range of questions.
- Conversations are private, persistent, searchable and exportable.
- Answers about uploaded documents are grounded in the document text.
- API key stays on the server; passwords are hashed; data is isolated per user.
- Streaming gives an immediate, responsive feel and can be stopped.
- Runs locally with no database server and uses a free-tier LLM.
- Clean, modern, responsive interface with dark mode.

## 12. Limitations

- Depends on an internet connection and on the availability and quota of the Gemini API.
- Scanned PDFs cannot be read because OCR is not included.
- Keyword-based retrieval can miss passages that use different wording from the question.
- LLMs can produce incorrect statements; answers should be verified.
- SQLite and a single-server design suit small-scale use rather than thousands of simultaneous users.
- Free-tier prompts may be used by the provider to improve its services, so sensitive information should not be entered.

## 13. Conclusion

IntelliBot AI demonstrates how a modern LLM can be turned into a complete, secure and user-friendly application. The project integrates streaming AI responses, persistent storage, authentication and document question answering within a single TypeScript code base, and can be installed on a normal Windows computer by a beginner. The work gave practical experience in full-stack development, API integration, database design, retrieval techniques and secure software practices.

## 14. Future Scope

- Semantic retrieval with text embeddings and a vector index.
- OCR for scanned documents and support for Word, PowerPoint and web pages.
- Image and voice input and spoken output.
- Editing earlier messages and branching conversations.
- Social login and password reset by email; role-based administration.
- Usage quotas, analytics and cost monitoring.
- Support for several LLM providers and locally hosted models.
- Deployment to the cloud with PostgreSQL, HTTPS and automated tests.

## 15. References

1. Google AI for Developers — Gemini API documentation, <https://ai.google.dev/gemini-api/docs>
2. Next.js documentation, <https://nextjs.org/docs>
3. Prisma documentation, <https://www.prisma.io/docs>
4. Tailwind CSS documentation, <https://tailwindcss.com/docs>
5. Robertson, S. and Zaragoza, H., "The Probabilistic Relevance Framework: BM25 and Beyond", Foundations and Trends in Information Retrieval, 2009.
6. Vaswani, A. et al., "Attention Is All You Need", NeurIPS, 2017.
