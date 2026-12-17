# Nemo — your money, explained

An AI personal-finance companion for the Humanity Founders hackathon assignment
(AI Full Stack Mobile Engineer). React Native + Expo app, Node API, SQLite.

Demo video: `video/nemo-demo.mp4` (3:35, voiceover and captions).
Android APK (70 MB): https://expo.dev/artifacts/eas/e-QHAt9AwCVHDVbEKJaSS8gHuW_rdfuqJJEWkfXaFPg.apk

This repo is the source.

## What it does

- **Onboarding in five questions** — name and currency, take-home income, fixed
  and variable expenses, savings and one goal. Each of the money steps also
  takes a spoken answer through one reusable mic component.
- **A dashboard that answers "what do I do next"** — safe-to-spend, a category
  donut, a goal ring, and one concrete nudge from the numbers rather than a wall
  of stats.
- **A budget tab** where moving a slider recomputes safe-to-spend on the server.
- **Nemo chat** with eight real tools: set a goal, log an expense, change income,
  set a budget, summarise a month, break spending down by category, check
  whether something is affordable, list goals. Every write returns an action
  chip and refreshes the dashboard.
- **Statement import** — a real CSV parser (date, description, amount) with a
  keyword-to-category map and a confirm step. A PDF is accepted and honestly
  deferred to the next sync instead of pretending to OCR.

## The rule that shapes the code

The client never computes a total it shows. The API returns one snapshot and the
app renders it, so a chat answer and the dashboard can never disagree.

## Layout

```
app/            Expo app (SDK 58), react-native-web for the browser build
  src/core/     shared domain: numbers, router, tools, dashboard, chat, seed
  src/screens/  splash, welcome, onboarding, dashboard, budget, chat, goal, history, settings
  src/components/  design system, Nemo character, mic button
server/         Node API (no framework), SQLite through node:sqlite
  index.js      routes, static web build
  sqlite-store.js  tables from the brief, write-through to disk
  model.js      optional model layer (Gemini / OpenAI / Grok)
video/          the demo video pipeline: script, TTS, Playwright recorder, ffmpeg assembly
```

## Running it

```bash
# API + web build on http://localhost:4000
cd server && node index.js

# native
cd app && npx expo start
```

No API key is needed. With no key the chat is answered by the intent router; set
`GEMINI_API_KEY`, `OPENAI_API_KEY` or `GROK_API_KEY` and the same tools are
called by the model instead, with a guard that rejects any reply whose figures do
not appear in the tool result.

## Notes and honest limits

- Voice input uses `expo-speech-recognition` on device and the browser
  SpeechRecognition API on web. Chrome on Linux refuses speech input, so the
  demo video shows the failure path and the "Type it instead" recovery rather
  than a faked transcript.
- The app falls back to running the same domain rules on device when the API is
  unreachable, so the APK is never a dead screen.
- Bank connection is out of scope, as the brief allows.
