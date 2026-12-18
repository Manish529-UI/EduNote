# 🎓 EduNote — AI-Powered Exam Preparation & Intelligent Note Generation Platform

<div align="center">

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://edu-note-sigma.vercel.app)
[![Backend Status](https://img.shields.io/badge/Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://edunote-otd4.onrender.com)
[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js_Express-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Groq LPU](https://img.shields.io/badge/Fast_AI-Groq_LPU-F55036?style=for-the-badge&logo=openai&logoColor=white)](https://groq.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

**An enterprise-grade EdTech SaaS application that transforms syllabus topics into syllabus-aligned, exam-oriented study material with interactive visual flowcharts, statistical charts, question banks, and instant PDF exports.**

[Explore Live App](https://edu-note-sigma.vercel.app) · [Report Bug](https://github.com/Manish529-UI/EduNote/issues) · [Request Feature](https://github.com/Manish529-UI/EduNote/issues)

</div>

---

## Study workflow

A new account receives 50 credits. Each new study guide costs 10 credits. Reopening, quick revision, downloading a saved PDF and retrieving a matching cached note are free. Top-ups buy additional generations at the same quality.

See [the production audit and deployment guide](PRODUCTION.md) for the exact file changes, API contracts, database indexes, configuration, test plan and rollout checks.

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend (React 19 + Vite)"]
        UI[TailwindCSS / Motion UI] --> AuthState[Redux Toolkit Auth & Credits]
        AuthState --> Form[Topic, level and exam]
        Form --> APIClient[Axios Bearer client]
        APIClient --> Visualizer[Mermaid.js + Recharts + ReactMarkdown]
    end

    subgraph Server["Backend (Node.js + Express 5)"]
        Router[Express Router] --> AuthMid[Firebase or JWT verification]
        AuthMid --> GenCtrl[Generate Controller]
        GenCtrl --> PromptBld[Prompt Builder Schema]
        
        subgraph AIPipeline["Dual-Engine Resilient AI Pipeline"]
            PromptBld --> Engine1{Primary: Groq LPU}
            Engine1 -->|Success| Validator[Zod and Mermaid validation]
            Engine1 -->|Fail / Timeout| Engine2[Gemini fallback]
            Engine2 --> Validator
        end

        Validator --> DB[(Atlas accounts, notes and orders)]
        GenCtrl --> PDFEngine[PDFKit Document Generator]
    end

    subgraph Payments["Payment Integration"]
        Razorpay[Razorpay Payment Gateway API] <--> Server
    end

    APIClient <-->|JSON and NDJSON| Router
```

---

## 💻 Tech Stack

### Frontend
- **Framework**: [React 19](https://react.dev/) with [Vite 7](https://vitejs.dev/)
- **Styling**: [TailwindCSS 4](https://tailwindcss.com/)
- **Animation & Transitions**: [Motion (Framer Motion)](https://motion.dev/)
- **State Management**: [Redux Toolkit](https://redux-toolkit.js.org/)
- **Visuals & Charts**: [Mermaid.js](https://mermaid.js.org/) & [Recharts](https://recharts.org/)
- **Markdown Processing**: [React Markdown](https://github.com/remarkjs/react-markdown)
- **Icons**: [React Icons](https://react-icons.github.io/react-icons/)

### Backend
- **Runtime & Framework**: [Node.js](https://nodejs.org/) & [Express 5](https://expressjs.com/)
- **Database**: [MongoDB Atlas](https://www.mongodb.com/) via [Mongoose 9](https://mongoosejs.com/)
- **AI Models**: Groq and Gemini streaming HTTP APIs
- **PDF Compilation**: [PDFKit](https://pdfkit.org/)
- **Payments**: [Razorpay REST API](https://razorpay.com/)
- **Security**: JSON Web Tokens (JWT), Bcrypt.js, Firebase Admin, CORS, Express-Rate-Limit

### Cloud & DevOps
- **Client Hosting**: [Vercel](https://vercel.com/) (Continuous Deployment from `main`)
- **API Hosting**: [Render](https://render.com/) (Web Service with Health Monitoring)
- **Database Cluster**: MongoDB Atlas AWS ReplicaSet

---

## 📁 Repository Structure

```plaintext
EduNote/
├── client/                     # Frontend Application
│   ├── src/
│   │   ├── components/         # Reusable UI Components
│   │   │   ├── FinalResult.jsx # Markdown, Headings & Question Bank Render
│   │   │   ├── MermaidSetup.jsx# Interactive SVG Flowchart Engine
│   │   │   ├── Navbar.jsx      # Navigation Bar with Credits Badge
│   │   │   ├── RechartSetUp.jsx# Interactive Recharts Component
│   │   │   ├── StudyHeader.jsx # Credit balance and library navigation
│   │   │   └── TopicForm.jsx   # Topic, exam and generation status
│   │   ├── pages/              # Routed Views (Home, Notes, Pricing, Auth)
│   │   ├── redux/              # Redux Slices (User, Credits, Session)
│   │   ├── services/           # Axios API Client & PDF Downloader
│   │   └── App.jsx             # Route Definitions & Master Layout
│   ├── package.json
│   └── vite.config.js
│
└── server/                     # Backend API Service
    ├── controllers/            # Controller Logic (Auth, Generate, PDF, Credits)
    ├── middleware/             # Auth JWT Verifier, Rate Limiters
    ├── models/                 # Mongoose Schemas (User, Notes, Transaction)
    ├── routes/                 # REST Route Handlers (/api/auth, /api/notes, etc.)
    ├── services/               # AI Orchestration Service (Groq + Gemini Fallback)
    ├── utils/                  # Prompt Builder, DB Connection, PDF Formatters
    ├── index.js                # Startup and shutdown
    └── package.json
```

---

## Local setup

Use Node 24 and a MongoDB replica set or Atlas. Copy the two example environment files to their respective .env files and fill in the values described in [PRODUCTION.md](PRODUCTION.md). Keep secrets on the server.

```sh
(cd server && npm ci && npm test)
(cd client && npm ci && npm run lint && npm test && npm run build)
```

Start the API in one terminal with `cd server && npm run dev` and the UI in another with `cd client && npm run dev`. The default local ports are 5000 and 5173.

## 👨‍💻 Author & Contact

**Manish Sharma**  
- **GitHub**: [@Manish529-UI](https://github.com/Manish529-UI)  
- **Project Repository**: [EduNote on GitHub](https://github.com/Manish529-UI/EduNote)  
- **Live Demo**: [edu-note-sigma.vercel.app](https://edu-note-sigma.vercel.app)

---

## 📜 License

This project is licensed under the **MIT License** — feel free to explore, fork, and build upon it!
