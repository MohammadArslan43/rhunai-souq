# Ruhani Souq Mobile App

Cross-platform **React Native (Expo SDK 58 + Expo Router)** mobile application and **Node.js + Express + MongoDB** backend styled with the Ruhani Souq (`ruhanisouq.com`) brand palette (`#0D4008`, `#166B0E`, `#D4AF37`, `#FAF8F5`).

## Project Structure

- `app/` — Expo Router navigation & screens (`(auth)`, `(tabs)`, `products/[id]`, `orders`, `settings`)
- `src/` — Reusable UI components (`components/`), domain modules (`features/`), API & storage (`services/`), state (`context/`, `store/`), theme tokens (`constants/`), hooks, and utilities
- `assets/` — Images, icons, fonts, and animations
- `backend/` — Express REST API (`controllers/`, `models/`, `routes/`, `middleware/`, `config/`, `repositories/`, `server.js`)
- `tests/` — Automated validation and backend API tests

## Running Locally

### 1. Start the Backend Server
Configure `backend/.env` (see `backend/.env.example`) and run:
```bash
npm --prefix backend start
```

### 2. Start the Expo App
```bash
npm start
```

### 3. Run Verification Checks
```bash
npx tsc --noEmit
npx expo lint
node --test tests/validation.test.mjs
```
