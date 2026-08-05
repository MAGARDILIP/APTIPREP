<p align="center">
  <img src="client/public/favicon.svg" alt="AptiPrep Logo" width="64" height="64" />
</p>

<h1 align="center">AptiPrep</h1>

<p align="center">
  <strong>A full-stack online assessment platform for creating, sharing, and practicing aptitude tests with real-time proctoring, live leaderboards, and detailed analytics.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js" alt="Node.js" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Redis-Upstash-DC382D?style=flat-square&logo=redis" alt="Redis" />
  <img src="https://img.shields.io/badge/Socket.io-4-010101?style=flat-square&logo=socket.io" alt="Socket.io" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
</p>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Project Structure](#-project-structure)
- [API Endpoints](#-api-endpoints)
- [Deployment](#-deployment)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🎯 Overview

**AptiPrep** is a production-ready, full-stack online examination platform built for educational institutions, coaching centers, and self-learners. It supports real-time exam proctoring, instant scoring, live leaderboards, and comprehensive result analytics — all powered by WebSocket communication and a robust REST API.

### Who is this for?

- **Educators** who want to create and manage tests with rich question types, sections, and scheduling
- **Students** preparing for placements, competitive exams, and academic tests
- **Organizations** running assessments with proctoring, invite-only access, and detailed analytics

---

## ✨ Features

### 🎓 Test Management
- **Multi-section tests** with independent time limits, question pools, and weightage
- **Question types**: Single-correct MCQ, Multi-correct MCQ with partial scoring
- **Rich text editor** (TipTap) for questions with code blocks, images, and math support
- **Bulk import** questions via CSV upload
- **Test scheduling** — set start/end times with auto-publish and auto-end via cron jobs
- **Invite-only tests** — generate unique invite codes for controlled access
- **Practice mode** — review questions with explanations after submission

### 📝 Examination Engine
- **Real-time proctoring** — tab-switch detection, window blur monitoring, violation logging
- **Live leaderboard** — rank updates pushed via Socket.io as participants submit answers
- **Waiting room** — countdown timer until test starts, with live participant count
- **Auto-submit** — automatically submits when time runs out (server-enforced)
- **Question navigation** — palette with answered/unanswered/flagged status
- **Negative marking** — configurable per question

### 📊 Analytics & Results
- **Detailed scorecards** — section-wise breakdown, accuracy metrics, time analysis
- **Performance charts** — built with Recharts (bar charts, pie charts, radar charts)
- **Comparative analytics** — percentile rank, average scores, difficulty distribution
- **Activity streaks** — daily login streak tracking with longest streak record

### 👤 User Management
- **JWT authentication** — access token (15min) + refresh token (7-day, httpOnly cookie)
- **Token refresh with race-condition protection** — smart rotation only after 24h to prevent rapid-refresh mismatches
- **Role-based access** — Student, Admin roles with protected routes
- **Profile management** — update name, college, avatar (Cloudinary)
- **Change password** — with strength validation and current password verification
- **Forgot password** — OTP-based reset via email (Brevo SMTP)

### 🔔 Real-Time Features
- **WebSocket notifications** — test invites, results published, system alerts
- **Live exam events** — user joined, user submitted, leaderboard updates
- **Socket.io Redis adapter** — horizontal scaling ready

### 🛡️ Security & Performance
- **Helmet.js** — HTTP security headers
- **Rate limiting** — Redis-backed (with in-memory fallback) per-IP throttling
- **CORS** — strict origin validation
- **Input validation** — express-validator on all endpoints
- **Password hashing** — bcrypt with 12 salt rounds
- **Secure cookies** — httpOnly, sameSite, secure flags

### 🔧 Admin Dashboard
- **User management** — view, search, activate/deactivate accounts
- **Platform analytics** — total users, tests, questions, attempts
- **Question bank** — centralized repository with category/subcategory organization
- **Category management** — create, edit, delete categories and subcategories

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React 19** | UI framework with hooks and Suspense |
| **Vite 8** | Build tool with HMR and code splitting |
| **Redux Toolkit** | Global state management (auth, user) |
| **Zustand** | Lightweight stores (exam state, notifications) |
| **React Router 7** | Client-side routing with lazy loading |
| **Tailwind CSS 3** | Utility-first responsive styling |
| **Framer Motion** | Page transitions and micro-animations |
| **TipTap** | Rich text editor for question creation |
| **Recharts** | Data visualization and analytics charts |
| **Socket.io Client** | Real-time WebSocket communication |
| **Axios** | HTTP client with interceptors |

### Backend
| Technology | Purpose |
|---|---|
| **Node.js + Express** | REST API server |
| **MongoDB + Mongoose** | Document database with schema validation |
| **Redis (ioredis)** | Caching, sessions, OTP storage, rate limiting, leaderboards |
| **Socket.io** | Bi-directional real-time communication |
| **JWT** | Stateless authentication (access + refresh tokens) |
| **bcrypt** | Password hashing |
| **Nodemailer + Brevo** | Transactional email (OTP, notifications) |
| **Cloudinary** | Image/avatar storage and CDN |
| **node-cron** | Scheduled jobs (auto-publish, auto-submit, auto-end) |
| **express-validator** | Request validation and sanitization |
| **Helmet** | HTTP security headers |
| **Multer** | File upload handling (CSV import) |

### Infrastructure
| Service | Purpose |
|---|---|
| **Vercel** | Frontend hosting (CDN, edge network) |
| **Render** | Backend hosting (Node.js web service) |
| **MongoDB Atlas** | Managed database (M0 free tier) |
| **Upstash Redis** | Serverless Redis with TLS |
| **Cloudinary** | Media storage and transformation |
| **Brevo SMTP** | Transactional email delivery |

---

## 🏗️ Architecture

```
┌─────────────────┐         ┌─────────────────────────────────┐
│   Vercel CDN    │         │          Render                  │
│                 │  HTTPS  │                                  │
│  React SPA      │◄───────►│  Express API + Socket.io         │
│  (Static Build) │         │  + Cron Jobs                     │
└─────────────────┘         └───────┬────────────┬─────────────┘
                                    │            │
                              ┌─────▼──────┐ ┌───▼──────────┐
                              │  MongoDB   │ │   Upstash    │
                              │  Atlas     │ │   Redis      │
                              │            │ │              │
                              │ • Users    │ │ • Sessions   │
                              │ • Tests    │ │ • OTP Store  │
                              │ • Attempts │ │ • Rate Limit │
                              │ • Questions│ │ • Leaderboard│
                              └────────────┘ └──────────────┘
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** ≥ 18
- **MongoDB** (local or Atlas)
- **Redis** (local or Upstash) — optional, app works without it

### Installation

```bash
# Clone the repository
git clone https://github.com/MAGARDILIP/APTIPREP.git
cd APTIPREP

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

### Configuration

```bash
# Copy the environment template
cp .env.example .env

# Edit .env with your credentials
# (MongoDB URI, JWT secrets, SMTP, etc.)
```

### Database Seeding

```bash
# From the server directory
cd server

# Seed admin user
npm run seed:admin

# Seed categories and subcategories
npm run seed:categories

# Or seed everything at once
npm run seed:all
```

### Running Locally

```bash
# Terminal 1: Start the backend
cd server
npm run dev          # Runs on http://localhost:5000

# Terminal 2: Start the frontend
cd client
npm run dev          # Runs on http://localhost:5173
```

---

## 🔐 Environment Variables

Create a `.env` file in the project root. See [`.env.example`](.env.example) for the full template.

| Variable | Description | Required |
|---|---|---|
| `MONGODB_URI` | MongoDB connection string | ✅ |
| `JWT_SECRET` | Access token signing key | ✅ |
| `JWT_REFRESH_SECRET` | Refresh token signing key | ✅ |
| `CLIENT_URL` | Frontend URL (CORS) | ✅ |
| `REDIS_URL` | Redis connection URL | ❌ |
| `CLOUDINARY_*` | Cloud image storage credentials | ❌ |
| `BREVO_SMTP_*` | Email SMTP credentials | ❌ |
| `ADMIN_EMAIL` | Admin seed account email | ❌ |
| `ADMIN_PASSWORD` | Admin seed account password | ❌ |

> **Note:** Redis, Cloudinary, and SMTP are optional. The app gracefully degrades without them — rate limiting falls back to in-memory, image uploads are disabled, and emails log to console.

---

## 📁 Project Structure

```
APTIPREP/
├── client/                    # React frontend (Vite)
│   ├── public/                # Static assets (favicon, icons)
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── common/        # Navbar, Modal, ErrorBoundary, Loader
│   │   │   ├── dashboard/     # Invite cards, notification panels
│   │   │   ├── exam/          # Question renderer, proctoring, leaderboard
│   │   │   ├── result/        # Score cards, charts
│   │   │   └── test/          # Question builder, CSV import, wizard steps
│   │   ├── hooks/             # Custom hooks (useTheme)
│   │   ├── pages/             # Route-level page components
│   │   ├── socket/            # Socket.io client setup
│   │   ├── store/             # Redux slices + Zustand stores
│   │   └── utils/             # API client, formatters
│   ├── vercel.json            # Vercel SPA rewrite rules
│   └── package.json
│
├── server/                    # Express backend
│   ├── config/                # Database, Redis, Cloudinary setup
│   ├── controllers/           # Route handlers (auth, user, test, etc.)
│   ├── jobs/                  # Cron jobs (auto-publish, auto-submit)
│   ├── middleware/            # Auth, rate limiting, validation
│   ├── models/                # Mongoose schemas (User, Test, Question, etc.)
│   ├── routes/                # Express route definitions
│   ├── scripts/               # Database seeders
│   ├── services/              # Email, leaderboard, notification services
│   ├── socket/                # Socket.io event handlers
│   ├── utils/                 # CSV parser, score engine, invite code gen
│   ├── server.js              # Entry point
│   └── package.json
│
├── .env.example               # Environment variable template
├── .gitignore                 # Git ignore rules
└── README.md                  # This file
```

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Create a new account |
| `POST` | `/api/auth/login` | Login and receive tokens |
| `POST` | `/api/auth/refresh` | Refresh access token |
| `POST` | `/api/auth/logout` | Invalidate session |
| `POST` | `/api/auth/forgot-password` | Request OTP for password reset |
| `POST` | `/api/auth/reset-password` | Reset password with OTP |

### Users
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/users/me` | Get current user profile |
| `PUT` | `/api/users/me` | Update profile |
| `PUT` | `/api/users/me/change-password` | Change password |
| `GET` | `/api/users/me/dashboard` | Dashboard stats |
| `GET/POST/DELETE` | `/api/users/me/bookmarks` | Manage bookmarks |

### Tests
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/tests` | Create a new test |
| `GET` | `/api/tests` | List available tests |
| `GET` | `/api/tests/:id` | Get test details |
| `PUT` | `/api/tests/:id` | Update test |
| `DELETE` | `/api/tests/:id` | Delete test |

### Attempts & Results
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/attempts/start` | Start a test attempt |
| `PUT` | `/api/attempts/:id/answer` | Save an answer |
| `POST` | `/api/attempts/:id/submit` | Submit attempt |
| `GET` | `/api/attempts/:id/result` | Get result |

### Admin
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/users` | List all users |
| `GET` | `/api/admin/stats` | Platform statistics |
| `PATCH` | `/api/admin/users/:id` | Update user status |

---

## 🌐 Deployment

The app is deployed on:
- **Frontend**: [Vercel](https://vercel.com) — auto-deploys from `main` branch
- **Backend**: [Render](https://render.com) — Node.js web service
- **Database**: [MongoDB Atlas](https://www.mongodb.com/atlas) — M0 free cluster
- **Cache**: [Upstash Redis](https://upstash.com) — serverless Redis with TLS

### Deploy Your Own

1. **Fork** this repository
2. **Set up external services**: MongoDB Atlas, Upstash Redis (free tiers)
3. **Deploy backend** to Render (root directory: `server`, start command: `npm start`)
4. **Deploy frontend** to Vercel (root directory: `client`, framework: Vite)
5. **Set environment variables** on both platforms
6. **Run seeds**: `npm run seed:all` via Render shell

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ❤️ by <a href="https://github.com/MAGARDILIP">Dilip Magar</a>
</p>
