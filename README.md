# Kural (குரல்) — Inclusive Voice-First Assistive Platform

**Kural (குரல்)** is an accessible, voice-first AI platform built for Indian students with speech impairments (dysarthria, stuttering, apraxia, cerebral palsy) and neurodevelopmental learning disabilities (dyslexia, ADHD). It bridges atypical classroom speech into clear spoken communication and replaces human exam-reader dependency with an interruptible AI Study Scribe.

---

live platform link: https://kural-tanj.onrender.com/
Youtube Demonstration Video Link: https://youtu.be/3WIBWoyZo8A

## 🚀 How to Run from GitHub

### 🔒 Zero-Secret Guarantee

No `.env` file or API keys are required to run Kural.

Kural automatically starts in **100% Local Offline Fallback Mode**, allowing you to run the application locally without configuring external AI services.

### Step 1: Clone the Repository

Open your terminal and execute:

```bash
git clone https://github.com/Abhi-repo-cs/kural.git
cd kural
```

### Step 2: Choose Your Setup Method

You can run Kural using Docker, Node.js, or local development mode.

#### Option A: Docker (Recommended)

**Prerequisites:**
- Docker Desktop installed.
- Docker Desktop running with the Docker Engine active.
- Linux containers enabled.

Run the following command:

```bash
docker-compose up --build
```

Alternatively, with newer Docker CLI versions:

```bash
docker compose up --build
```

Once the application starts, open:

**http://localhost:3000**

For the best experience, use **Google Chrome** or **Microsoft Edge**.

To stop the application:

```bash
docker-compose down
```

#### Option B: Run Directly with Node.js

**Prerequisite:** Node.js 18+ (Node.js 20 recommended).

Install dependencies:

```bash
npm install
```

Build the application:

```bash
npm run build
```

Start the application:

```bash
npm start
```

Open **http://localhost:3000** in your browser.

#### Option C: Local Development Mode (Hot Reload)

For development, run the backend and frontend separately using two terminal windows.

**Terminal 1 – Backend API Server (Port 3000)**

```bash
npm start
```

**Terminal 2 – React + Vite Development Server (Port 5173)**

```bash
npm run dev
```

The Vite development server uses the `/api` proxy to communicate with the backend.

Open **http://localhost:5173** to access the development version.

### ☁️ Optional: Enable Cloud Gemini Mode

Kural supports an optional cloud-based Gemini integration.

To configure it, create your local environment file.

**macOS / Linux:**

```bash
cp .env.example .env
```

**Windows PowerShell:**

```powershell
copy .env.example .env
```

Configure the required environment variables in `.env` according to the provided `.env.example` file.

> **Note:** Cloud Gemini Mode is optional. Kural can run without API keys using its built-in local offline fallback mode.


## Key Features

### 1. Module A — Semantic Speech Bridge (`Alt+1`)
- **Judge Split-Screen Comparison:** Contrasts Standard ASR failure (~79–85% Word Error Rate on dysarthric speech) against Kural’s real-time semantic reconstruction.
- **1-Click Benchmark Triggers (No Mic Required):** Instant test scenarios in **Tamil**, **Hinglish**, and **English**, plus live Web Speech API microphone capture (`ta-IN` / `en-IN`).
- **Phoneme & Disfluency Repair:** Strips hesitation fillers (`uh`, `um`, `mm`), collapses stuttered syllables, aligns academic vocabulary, and reads the reconstructed classroom sentence aloud via Web Speech Synthesis (`Alt+S`).

### 2. Module B — Interactive Exam Reader & AI Study Scribe (`Alt+2`)
- **Board-Aligned Study Material:** Pre-loaded **NCERT** & **Tamil Nadu State Board** chapters (*Ohm's Law*, *Photosynthesis*, *Pythagoras Theorem*), plus `.txt` / `.md` file upload and paste support.
- **Synchronized Sentence Reader:** Reads line-by-line with live sentence highlighting and adjustable speed (`0.75x`, `1.0x`, `1.25x`).
- **Mid-Sentence Barge-In (`Interrupt & Ask` / `Alt+I`):** Pause reading at any instant, ask *"Explain that formula simply"* or *"Summarize this in Tamil"* (by text or voice), hear the immediate spoken explanation, and resume from the exact paused sentence.

### 3. Module C — Offline Edge & Biometric Privacy Monitor
- **Zero-Secret Startup:** Runs 100% interactively out of the box without any `.env` file or API keys, displaying `"Gemini API Key Not Set — Running in Local Offline Fallback Mode"`.
- **Cloud ↔ Edge Toggle:** Switch anytime between **Cloud Gemini 2.5 Flash** and **100% Offline Edge Fallback Mode**.
- **Privacy & Accessibility:** Displays `0 Bytes` biometric retention telemetry, `Disabled` external model training, and a **Dyslexia Spacing** typography toggle in a WCAG AAA high-contrast UI.

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|               Browser Client (React 18 + Tailwind + Vite)         |
|  - WCAG AAA High-Contrast UI & Dyslexia Typography Toggle         |
|  - Web Speech Synthesis (ta-IN / en-IN) & Speech Recognition      |
|  - Client Edge Engine (zero-latency local inference when offline) |
+----------------------------------+--------------------------------+
                                   | HTTP (Port 3000)
                                   v
+-------------------------------------------------------------------+
|          Unified Express Server (server.js — Single Container)    |
|  - Static Asset Serving (/dist)                                   |
|  - GET  /api/health        -> Capability & 0-byte retention check |
|  - POST /api/reconstruct   -> Gemini 2.5 Flash OR Offline Engine  |
|  - POST /api/ask-reader    -> Study Scribe Q&A OR Offline Engine  |
+-------------------------------------------------------------------+
