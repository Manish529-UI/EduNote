# EduNote production upgrade

Base revision `a3430e318d9caab9419ba7275cba3a101d12261c` on main. The changes below are for a coordinated client and API release. This review covers the repository and public root responses. The deployed build revision, provider dashboards, credentials, production database, logs and signed-in traces were unavailable.

## 1. Root causes and priority

| Area | Finding in the base revision | Release decision |
|---|---|---|
| Authentication | No Firebase SDK or Google button. The API expected a locally signed JWT and preferred a cookie over the supplied Authorization header. A stale cookie could defeat a valid bearer. A Firebase token would fail local verification. | Accept explicit Bearer only. Use Firebase Admin verification for Google ID tokens and pinned HS256 for existing password users. Diagnose any remaining live 401 with a signed-in trace. |
| Login latency | Fixed 800/1000 ms redirects, eagerly imported visual libraries, whole-app loading gate and unrestricted profile fields including an expanding notes array. | Lazy routes, no artificial delay, single-flight profile fetch, projected lean profile, private ETag revalidation. |
| Startup | HTTP waited on MongoDB and payment secrets were required at module import. A single public root GET measured 0.49 s to first byte on Vercel and 21.50 s on Render. | Listen before DB readiness and warm on login interaction. This sample includes network effects and cannot identify cold starts or predict post-release latency. |
| AI and quality | Up to 20 + 35 + 35 seconds of sequential provider timeouts, buffered output, simulated progress, optional visuals and a schema check that accepted partially populated data. The quick mode prompt removed explanations. | Two bounded streams, validated output, persisted per-user reuse and a client revision view. Factual accuracy still requires academic review. |
| Billing | Generation read a balance, wrote a note and saved the user separately. Verification used a client-selected price and had no durable owner-bound order or duplicate protection. | MongoDB transactions for both operations. A single credit grant for a captured payment through either callback or webhook. |
| Library and export | History returned all summaries. PDF accepted client-supplied content. Diagrams depended on fragile text rewrites and screenshot instructions. | Indexed cursor paging, folders, diagram bookmarks, owner-checked PDF and strict rendering. |

## 2. Exact changes by file

### client/

| Files | Changes |
|---|---|
| `src/main.jsx`, `src/App.jsx` | Remove the global token interceptor. Load page bundles on demand, guard private routes only, sync on focus and show a recoverable connection error. |
| `src/services/firebase.js` | Firebase Web Auth, Google popup, tab session persistence and sign-out. |
| `src/services/api.js` | One scoped Axios instance for HTTP and streamed generation. Wait for restored Firebase state, attach getIdToken(), coalesce forced refresh and replay one rejected request. Retry transient reads once. Migrate a legacy localStorage token into sessionStorage. Reject responses from superseded sessions. |
| `src/pages/Auth.jsx`, `src/pages/ResetPassword.jsx` | Warm API on interaction, conditionally show Google, reuse password login response and send password recovery via the shared client. |
| `src/components/Navbar.jsx`, `src/components/Footer.jsx`, `src/pages/Home.jsx` | Consistent sign-out from both menus, credit cost and full-value onboarding. |
| `src/redux/userSlice.js`, `src/components/StudyHeader.jsx` | Balance and remaining new guides, low-credit warning, library and pricing navigation. |
| `src/components/TopicForm.jsx`, `src/pages/Notes.jsx` | Per-account draft in sessionStorage, stream progress, disconnect cancellation, paid/cache receipt and dismissible exhaustion dialog. |
| `src/components/FinalResult.jsx` | Full guide, revision table, original PYQ-style questions, saved note ID for export, text fallback for older notes. |
| `src/components/MermaidSetup.jsx`, `src/components/RechartSetUp.jsx` | Parse Mermaid, sanitize SVG and display via an image URL. Reject unsafe legacy diagrams. Check finite chart values and provide a readable data list. |
| `src/pages/History.jsx` | Load older pages, filter across folders and saved diagrams, move notes, save a diagram bookmark and reopen full content. |
| `src/pages/Pricing.jsx`, `src/pages/PaymentSuccess.jsx`, `src/pages/PaymentFailed.jsx` | Send only order, payment and signature at verification. Separate pending capture from confirmed credit. Poll order state for delayed webhooks. Return to notes after success. |
| `src/services/api.test.js`, `eslint.config.js` | Vitest covers session handling, forced refresh, safe retry limits and API scoping. Recognize Motion JSX usage in lint. |
| `.env.example`, `package.json`, `package-lock.json` | Firebase Web config, DOMPurify, pinned Mermaid, Vitest and audited lockfile. |

### server/

| Files | Changes |
|---|---|
| `index.js`, `app.js`, `utils/connectDb.js` | Startup checks, HTTP timeouts and shutdown, exact origins with PATCH and Authorization preflight, raw webhook before JSON, readiness after replica-set and index initialization. |
| `middleware/isAuth.js`, `utils/token.js` | Verify signature, expiration and project through Firebase Admin, require verified Google identity, bind by unique UID. Check legacy JWT algorithm and reset version. Missing credentials return 401. A conflicting email returns 409 and directs the user to password login. |
| `models/user.model.js`, `controllers/auth.controller.js`, `controllers/user.controller.js` | One 50-credit wallet per new account, password required only for local accounts, single-use reset, compact profile and private revalidation. |
| `utils/promptBuilder.js` | One prompt and Zod contract across all balances. Require developed principles, ordered steps, edge cases, distinct worked problems, short and long questions, revision rows and a numerical chart. Construct diagrams from restricted labels. |
| `services/gemini.services.js` | Stream provider SSE, bound size, abort after 30 s on Groq or 45 s on Gemini, parse JSON, validate Mermaid and fall back on failed checks. Log timing and error class without prompts or keys. |
| `controllers/generate.controller.js`, `routes/genrate.route.js` | Input limits, per-account generation rate limit, versioned key, NDJSON events and transaction for guarded debit plus note insert. Preserve original route filename. |
| `models/notes.model.js`, `controllers/notes.controller.js` | Indexed user-scoped history, cache uniqueness, folders and saved-diagram filters. Restrict edits to folder and diagramSaved. |
| `controllers/pdf.controller.js` | Lazy PDFKit, owned note lookup, A4 page headers, vector diagram summaries, horizontal comparison bars and revision table. These printable layouts differ from interactive charts. Older diagrams without structured labels use source text. |
| `models/order.model.js`, `routes/credits.route.js`, `controllers/credits.controller.js` | Persistent order, authenticated status, server-owned pricing, bounded Razorpay REST requests, timing-safe HMAC checks and transactional fulfillment. |
| `test/fixture.js`, `test/production.test.js` | Local replica-set integration tests with streamed and signed fixtures. |
| `.env.example`, `package.json`, `package-lock.json` | Firebase Admin, Zod, Mermaid, embedded font packages and MongoDB test tooling. Removed unused provider SDKs and cookie parsing. |

The root README points to this guide. To inspect or export an exact patch after fetching the branch, run

```sh
git fetch origin codex/edunote-production-upgrade
git diff a3430e318d9caab9419ba7275cba3a101d12261c origin/codex/edunote-production-upgrade -- client/ > client.patch
git diff a3430e318d9caab9419ba7275cba3a101d12261c origin/codex/edunote-production-upgrade -- server/ > server.patch
```

## 3. Database and API contract

Use Atlas or a transaction-capable replica set. Startup waits for the following Mongoose indexes before serving API traffic. Prebuild them during maintenance for a large collection. Existing email uniqueness remains. Check duplicate emails and existing firebaseUid values, especially explicit nulls, before a rollout.

```js
db.usermodels.createIndex({firebaseUid:1},{unique:true,sparse:true})
db.notes.createIndex({user:1,_id:-1})
db.notes.createIndex({user:1,folder:1,_id:-1})
db.notes.createIndex({user:1,diagramSaved:1,_id:-1})
db.notes.createIndex({user:1,cacheKey:1},{unique:true,partialFilterExpression:{cacheKey:{$type:"string"}}})
db.creditorders.createIndex({orderId:1},{unique:true})
db.creditorders.createIndex({paymentId:1},{unique:true,sparse:true})
```

Keep existing credits, note IDs and ownership. Existing password JWTs without a version are version zero. History uses notes.user directly. No wallet reset or destructive backfill is needed. Old guides without a cache key remain readable, but entering that topic again creates a new upgraded guide at normal cost. The key includes schema version, topic, class and exam with NFC and whitespace normalization. Case is retained for scientific notation. Cache scope is the account and the saved guide has no TTL. Increment the version deliberately when changing the study contract.

Each new guide costs 10 credits. The first 50 credits buy five full guides. At zero, new topics pause. Saved guides, bookmarks, cached copies and exports remain accessible. Top-ups are one-time purchases, including the Pro Pass. ₹100 buys 50 credits, ₹200 buys 120 and ₹500 buys 300. No subscription, expiry or priority model is implied.

| Request | Contract |
|---|---|
| GET /healthz and /readyz | Liveness and DB/index readiness. The latter returns 503 until ready. |
| POST /api/auth/register and /api/auth/login | Existing password forms receive user and token. Client sign-out clears the active session. Cookie-only API consumers must migrate. |
| GET /api/user/currentuser | Bearer required. Returns _id, name, email, credits, isCreditAvailable and createdAt. Private ETag revalidation with Vary Authorization. |
| POST /api/notes/generate-notes | JSON with topic, optional classLevel and examType. Visuals always included. Accept application/x-ndjson for provider, definition, heartbeat and done or error events. Cache hits and ordinary requests return JSON with data, noteId, creditsLeft and cached. Check terminal events even on HTTP 200. A balance failure is 402 before headers or an error event with status 402 after headers. |
| GET /api/notes/getnotes | Newest 40 summaries by descending ObjectId. Pass before with the last ID, optional folder and saved=true. includeFolders=true returns items and folders. |
| GET or PATCH /api/notes/:id | Read your note or send a partial object containing folder and/or diagramSaved. Empty folder removes assignment. Bookmarks reference the diagram stored with the note. |
| POST /api/pdf/generate-pdf | Send noteId only. Returns application/pdf. An unknown or foreign ID returns 404. |
| POST /api/credit/order | Send amount as an allowed integer in rupees. Returns orderId, currency, amount in paise, credits and publishable keyId. |
| POST /api/credit/verify | Send razorpay_order_id, razorpay_payment_id and razorpay_signature. Server checks owner, signature and captured payment. 202 means pending. |
| GET /api/credit/order/:id | Owner-only paid flag for delayed confirmation. |
| POST /api/credit/webhook | Razorpay payment.captured event signed over raw JSON with the dedicated secret. Valid duplicates return 204. No browser authentication. |

AI calls happen outside transactions. Concurrent identical misses can consume multiple provider calls, but the transaction rechecks the cache and commits a single debit. After an interrupted response, reload history or retry the same inputs. After uncertain payment confirmation, check order state and reconcile before charging again.

## 4. Environment variables

Use the example files in each app. Keep real values outside source control.

| Location | Settings |
|---|---|
| Vercel | VITE_SERVER_URL=https://edunote-otd4.onrender.com and Firebase Web values VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_API_KEY. Rebuild on change. |
| Render | NODE_ENV=production, CLIENT_URL=https://edu-note-sigma.vercel.app, platform PORT, MONGODB_URL with majority writes, JWT_SECRET of 32+ high-entropy characters and FIREBASE_PROJECT_ID matching the browser. Preserve an existing strong JWT secret for continuity. |
| Render AI | GROQ_API_KEY, GROQ_MODEL, GEMINI_API_KEY, GEMINI_MODEL. Defaults are openai/gpt-oss-120b and gemini-3.5-flash-lite. On 404, selected 5xx responses or timeout, try one alternate within each provider budget (by default openai/gpt-oss-20b and gemini-3.6-flash). Verify streaming JSON availability in your account before launch. |
| Render payments | RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET. Use a matched test or live set. |
| Render email | SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS and EMAIL_FROM for recovery. EMAIL_USER and EMAIL_PASS support Gmail. Verify outbound SMTP on the chosen plan. |

Firebase verification uses project ID and public certificates. Never expose a service-account key in Vite. The SDK verifies unexpired tokens without an additional online account-revocation lookup on every request. Decide whether sensitive actions require stronger revocation checks. Password tokens expire in seven days and password reset invalidates existing tokens. Browser session storage remains accessible to same-origin scripts. Keep third-party scripts limited and enforce an appropriate CSP after checking Firebase and Razorpay.

## 5. Deployment and rollback checklist

1. Back up Atlas, validate balances and indexes on a staging copy and confirm the transaction tests pass. Use Node 24. Run the README checks. The first server test run downloads a MongoDB binary.
2. Enable Google in Firebase Authentication, add the exact Vercel and staging hostnames to Authorized domains and verify the browser project matches Render. Keep the emulator host unset. A password account with the same email must use password login. No automatic email merge is performed.
3. Configure Render with root server, build `npm ci --omit=dev`, start `npm start` and health path /readyz. Use /healthz for process liveness. Align Render and Atlas regions. An always-on Render instance is the reliable way to avoid idle spin-down. Health checks and client warmup cannot guarantee that.
4. Enable Razorpay automatic capture. Register https://edunote-otd4.onrender.com/api/credit/webhook for payment.captured. Verify a test order with checkout closed before the callback, confirm delivery and check a single grant. Resolve pre-release in-flight orders against Razorpay before switching because legacy orders lack a local record. Refund and dispute reconciliation remains an operational process.
5. Deploy Vercel with root client, build `npm ci && npm run build` and output dist. Coordinate the API and client switch because PDF and bearer contracts changed. Test cross-origin preflight on the approved domains. Avoid sending preview deployments to production billing or data.
6. Monitor cold and warm p50/p95 for currentuser, first definition, completed notes, provider failures and pending captures. Track first saved guide, repeat visits, exhaustion, paid conversion, refunds and support tickets using aggregated counts. Avoid logging note contents or tokens. Validate the economics of user signup abuse before scaling. IP and user limiters are process-local. Use a shared store across multiple replicas.
7. If payments fail, pause new checkout and reconcile pending orders before rollback. Keep the verified webhook receiver and order records available. Roll the client and API back together to a previously verified compatible build. Never replay legacy credit grants or restore an old wallet snapshot over newly settled payments.

## 6. Edge case test plan and release gates

| Area | Automated or local verification | Staging checks before live use |
|---|---|---|
| Auth | Anonymous startup, shared profile lookup, one forced refresh, repeated 401, stale cookie, projected 304, duplicate Google signup, provider and email checks, single-use reset | Real popup on mobile and desktop, blocked popup, expired token, project mismatch, password collision, tab close and sign-out. Inspect 401s by auth method without logging credentials. |
| AI | Malformed Groq stream to Gemini, both unavailable, invalid charts, missing examples, malformed labels and transaction rollback | Run quantitative and humanities topics against both real models. Check reasoning, units, diagrams and illustrative scoring. Check cancellation, proxy buffering and slow first byte. Schema checks do not establish factual correctness. |
| Credits | Parallel identical requests and four concurrent attempts on the last ten credits, cache at zero and failed persistence | Two devices, repeated clicks, browser disconnect after commit and a top-up during generation. Confirm no negative balance or extra charge. |
| Library | Owner isolation, folder filtering, saved diagram flag and PDF bytes. Mobile Chromium exercised registration through exhaustion with mocked AI, including flowchart, sequence and mind map. | More than 40 guides, older records with incomplete fields, long text, fonts and page breaks, chart legends and saved diagrams reopened after payment. |
| Payments | Changed browser price, wrong owner, mismatched amount, bad signature, authorized payment, simultaneous callback and duplicate signed webhooks | Real Razorpay test-mode cancellation, delayed capture, delivery retry and order reconciliation. Compare order, payment and wallet records before enabling live keys. |

Local verification uses an isolated replica set, mocked provider streams, mocked Firebase SDK responses and signed test fixtures. No live charge, production database migration or provider quality benchmark was performed.
