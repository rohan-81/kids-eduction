# KidsZone — Learn, Play & Grow 🌟

[![React Native](https://img.shields.io/badge/React_Native-0.88.0-61DAFB?style=flat-square&logo=react&logoColor=white)](https://reactnative.dev/)
[![Expo SDK](https://img.shields.io/badge/Expo_SDK-58.0.0-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Django](https://img.shields.io/badge/Django-5.x-092E20?style=flat-square&logo=django&logoColor=white)](https://www.djangoproject.com/)
[![Tests](https://img.shields.io/badge/Tests-64%20Suites%20%7C%20717%20Passed-brightgreen?style=flat-square)](tests/)

**KidsZone** (`com.kidszone.learning`) is an offline-first, trilingual (**Gujarati • Hindi • English**) learning app for children aged **2 to 8 years**. It combines interactive lessons, handwriting tracing, 14 educational games, creative studios, coin rewards, and parent controls across **Android, iOS, and Web**.

---

## 📋 Table of Contents

- [✨ Why KidsZone?](#-why-kidszone)
- [🎯 Age-Based Learning Tiers](#-age-based-learning-tiers)
- [📚 Curriculum & Features](#-curriculum--features)
  - [1. Lessons, Audio & Handwriting Tracing](#1-lessons-audio--handwriting-tracing)
  - [2. 14 Educational Games](#2-14-educational-games)
  - [3. Creative, Coins & Rewards](#3-creative-coins--rewards)
  - [4. Parent Corner & Child Safety](#4-parent-corner--child-safety)
- [🛠️ Tech Stack](#️-tech-stack)
- [📁 Project Structure](#-project-structure)
  - [📘 Full Architecture & Developer Guide](docs/PROJECT_ARCHITECTURE_AND_GUIDE.md)
- [🚀 Quick Start (Local Development)](#-quick-start-local-development)
  - [1. Frontend (Expo / React Native)](#1-frontend-expo--react-native)
  - [2. Backend (Django REST + PostgreSQL / SQLite)](#2-backend-django-rest--postgresql--sqlite)
- [🧪 Tests, Typecheck & Data Sync](#-tests-typecheck--data-sync)
- [📡 Main Backend API Routes](#-main-backend-api-routes)
- [📦 Building for Android & iOS](#-building-for-android--ios)

---

## ✨ Why KidsZone?

- **100% Offline-First Core:** All **773 lessons** across **41 categories**, **427 quiz questions**, games, worksheets, and audio prompts work offline using bundled TypeScript datasets, syncing automatically when online.
- **Full Trilingual Experience:** Instant switching across **Gujarati (`gu`)**, **Hindi (`hi`)**, and **English (`en`)** for UI labels, numerals, phonics, facts, and voice narration.
- **Unified Voice + Knowledge Audio:** Every concept lesson reads out the clean topic label and age-tailored educational fact together, with automatic **Gujarati-to-Devanagari TTS fallback** so narration works reliably on both iOS and Android devices without preinstalled Gujarati voice packs.
- **Calm, Kid-Friendly Design:** Soft pastel claymorphic cards, large touch targets, encouraging feedback, and zero third-party ads or trackers.

---

## 🎯 Age-Based Learning Tiers

| Age Group | Focus | What Unlockable Views Show |
|---|---|---|
| **Ages 2–4 (Pre-School)** | Visual & sound discovery | Alphabet, basic numbers `1–10`, colors, shapes, animals with animal voices, fruits. |
| **Ages 4–6 (Class 1–2)** | Literacy & early math | Full Gujarati/Hindi Varnamala & Barakhadi, phonics tips, sentence examples, counting & basic math. |
| **Ages 6–8 (Class 3–5)** | Full syllabus mastery | All **773 lessons**, Ghadiya (`1–10` tables), Fractions, Decimals, Time, Money, GK (Monuments, Geography, Inventions, Symbols), Science, and "Did You Know?" facts. |

---

## 📚 Curriculum & Features

### 1. Lessons, Audio & Handwriting Tracing
- **41 Learning Categories / 773 Lessons** covering Gujarati (`gu-varnamala`, `gu-barakhadi`), Hindi (`hi-varnamala`), English (`en-alphabet`, `en-phonics`, `en-vowels`, `en-words`, `en-grammar`, `en-nouns`, `en-verbs`, `en-sentences`), Numbers (`1–100`), Math (`+ − × ÷`, Fractions, Measurement, Decimals, Missing Numbers, Word Problems, Time, Money, Ghadiya `1–10`), Science (Animals, Plants, Human Body, Water & Air, Weather, Earth, Space, Discoveries), and General Knowledge (States, Countries, Monuments, History, Geography, Vehicles, Personalities, Inventions, National Symbols, Sports).
- **Geometric Handwriting Engine (`src/utils/tracingEngine.ts`):** Evaluates finger/stylus stroke accuracy, path coverage, and structural segments without artificial score inflation.

### 2. 14 Educational Games
Found in `app/games/` and `src/data/gamesData.ts`:
1. **Balloon Pop** (`balloon-pop`)
2. **Colors & Shapes Quiz** (`colors-shapes`)
3. **Picture Matching** (`picture-matching`)
4. **Counting Challenge** (`counting`)
5. **Picture Jigsaw Puzzle** (`picture-puzzle`)
6. **Supermarket Shopping** (`shopgame`)
7. **Find the Correct Object** (`find-object`)
8. **Word Builder** (`wordbuilder`)
9. **2-Player Battle Quiz** (`duel`) — face-to-face split-screen multiplayer with spoken prompts
10. **Math Magic Quiz** (`math-quiz`)
11. **Memory Match Cards** (`memory-match`)
12. **Missing Letter Puzzle** (`missing-letter`)
13. **Find the Correct Letter** (`find-letter`)
14. **Listen & Choose** (`listen-choose`)

### 3. Creative, Coins & Rewards
- **Stickers & 3D Scene Maker (`app/stickers.tsx`):** 24 stickers & custom scene backdrops unlockable with earned coins, plus animated trilingual story narration.
- **Knowledge Garden (`app/garden.tsx`):** Grow plants and unlock garden seeds & decorations with coins.
- **Avatar Studio (`app/avatar.tsx`):** 26 customizable avatar characters & accessories.
- **Coloring & Drawing (`app/coloring.tsx`, `app/drawing.tsx`):** 8 coloring templates + freehand guided shape drawing pad.
- **Rhymes & Moral Stories (`app/rhymes.tsx`, `app/stories.tsx`):** 17 nursery rhymes and 8 interactive moral stories with word-glow narration sync.
- **Adventure Map, Missions, Daily Challenge, Habits, Certificates & Worksheets:** 50-level Adventure Map (`app/adventure.tsx`), Daily Habits (`app/calendar_habits.tsx`), Daily Missions & Challenges, plus web PNG/PDF export and mobile `Share.share` for earned **Certificates** (`app/certificate.tsx`) and **Practice Worksheets** (`app/worksheets.tsx`).

### 4. Parent Corner & Child Safety
- **Math-Challenge Parent Gate (`src/components/fun/ParentGate.tsx`):** Protects parent settings, time limits, sound settings, and account actions behind a multiplication check.
- **Screen-Time & Bedtime Lock (`src/components/ScreenWellnessOverlay.tsx`):** Tracks daily active minutes and locks the screen smoothly when limits are reached.
- **Safe Cloud Sync (`backend/progress/`, `backend/gamification/`):** Authenticated progress sync uses per-device coin counters and bounded earn buckets to keep offline/multi-device coin balances accurate.
- **Zero Ads & Minimal Permissions:** No ad SDKs; dev overlay (`SYSTEM_ALERT_WINDOW`) and unused recording (`RECORD_AUDIO`) permissions are blocked in release configs.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Mobile & Web App** | React Native `0.88.0`, Expo SDK `58`, Expo Router, TypeScript `6.0`, Hermes, New Architecture |
| **Audio & Graphics** | `expo-audio`, `expo-speech`, `expo-image`, `react-native-svg`, custom PNG/WebP 3D renders |
| **Backend API** | Python `3.11+`, Django `5.x`, Django REST Framework, Gunicorn, WhiteNoise |
| **Database** | PostgreSQL (via `DATABASE_URL` / Neon in production) or SQLite (local fallback) |
| **Testing & Lint** | Jest (`jest`), TypeScript (`tsc --noEmit`), ESLint (`eslint`) |

---

- **Guest Mode Game Limit:** Guests can finish **5 games a day** (shared across all games); signed-in families have no limit, and lessons, stories, and rhymes are unrestricted. *(The **Magic Story** maker shows a "Coming Soon" banner.)*
- **Child-Safe Privacy & Certificates:** Guest mode needs no account; parent accounts store only username, password, optional email, and children's nicknames/progress. Earned certificates use the child's nickname and can be downloaded/printed by signed-in families.

## 📁 Project Structure

> 📘 **For the complete, verified map of every screen, service, API endpoint and data flow, see [`docs/PROJECT_ARCHITECTURE_AND_GUIDE.md`](docs/PROJECT_ARCHITECTURE_AND_GUIDE.md).**

```text
kids-education-main/
├── app/                         # Expo Router screens (40 screens)
│   ├── _layout.tsx              # Root stack, theme background, global audio & wellness watcher
│   ├── home.tsx                 # Main child dashboard
│   ├── lessons/                 # Lesson explorer (index.tsx) & lesson player ([id].tsx)
│   ├── games/                   # Game hub (index.tsx), game runner ([type].tsx), 2-player duel (duel.tsx)
│   ├── stickers.tsx             # Sticker album, coin shop & 3D Scene Maker
│   ├── garden.tsx               # Virtual knowledge garden & coin shop
│   ├── adventure.tsx            # 50-level Adventure Map
│   ├── certificate.tsx          # Milestone certificates (web PNG/print + mobile Share)
│   ├── worksheets.tsx           # Printable / shareable practice sheets
│   └── parents.tsx              # Parent analytics, profiles & controls
├── src/
│   ├── components/              # Reusable UI (clay buttons, KidModal, 3D visuals, StickerSceneMaker)
│   ├── context/AppContext.tsx   # App state, coin spending, profile & progress storage
│   ├── data/                    # Bundled lessons, games, categories, rhymes, stickers, challenges
│   ├── services/                # audioService, rhymeAudioService, apiService, backendService, storageService
│   └── utils/                   # tracingEngine, ageDetailHelper, stickerSceneStory, languageData
├── backend/                     # Django REST backend
│   ├── config/                  # Settings, URLs, WSGI
│   ├── lessons/                 # Categories, lessons, TTS proxy, import_all_data command
│   ├── gamification/            # Coins, device counters, wallet shop unlocks, adventure levels
│   ├── progress/                # Progress sync & analytics endpoints
│   ├── accounts/, child_profiles/, creative/, parent_controls/, personalization/, questions/, rewards/, rhymes/, stories/
│   └── data_exports/kidszone_data.json
├── plugins/                     # Expo config plugin (withSmallAndroidApk.js)
├── scripts/                     # Data exporter (export_static_data.ts) & content helpers
├── tests/                       # 64 Jest test suites (717 tests)
├── app.json & app.config.js     # Expo app metadata & release HTTPS/media URL validation
└── eas.json                     # EAS Build profiles (development, preview, production)
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js** `v20+`
- **Python** `3.10+`
- **Git**

### 1. Frontend (Expo / React Native)

```bash
# 1. Clone the repository
git clone https://github.com/rohan-81/kids-eduction.git
cd kids-eduction

# 2. Install dependencies
npm install --legacy-peer-deps

# 3. Optional: copy env template if connecting to a custom/live API
cp .env.example .env

# 4. Start Expo dev server
npm run start
```

Inside the Expo terminal:
- Press **`w`** to open in your web browser.
- Press **`a`** to run on an Android emulator / connected device.
- Scan the QR code with **Expo Go** on Android or iOS.

On the web, Hindi and Gujarati use a higher-quality matching browser voice when available.
Otherwise the browser downloads Indic Tiny TTS model weights and synthesizes speech locally.
The first model requires about 91 MB of downloads for the model and shared vocoder.
If the model cannot load or read a prompt, the web app can still use its bundled eSpeak NG voice.
If dependencies were installed with `--ignore-scripts`, run `npm run postinstall`
to copy the speech runtime before starting or exporting the web app.

The [Hindi model](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-hindi) and
[Gujarati model](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-gujarati) are by
Sulabh Katiyar under CC BY 4.0. They use the [Vocos 24 kHz vocoder](https://huggingface.co/charactr/vocos-mel-24khz).
The web assets also include the eSpeak NG GPL license and upstream build instructions.

### 2. Backend (Django REST + PostgreSQL / SQLite)

```bash
cd backend

# Create & activate virtual environment
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

# Install Python packages
pip install -r requirements.txt

# Configure backend/.env (or omit DATABASE_URL to use local db.sqlite3)
# Run migrations & load all 1,350 curriculum/game records
python manage.py migrate
python manage.py import_all_data

# Start backend server on port 8000
python manage.py runserver 0.0.0.0:8000
```

API will be available at `http://127.0.0.1:8000/api/`.

---

## 🧪 Tests, Typecheck & Data Sync

```bash
# TypeScript check
npx tsc --noEmit

# ESLint check
npx eslint app src

# Full Jest unit & audit test suite (64 suites, 717 tests)
npm test -- --no-coverage --runInBand

# Re-export static TS data to backend/data_exports/kidszone_data.json
npm run export:data
```

In `backend/`:

```bash
python manage.py check
python manage.py import_all_data --refresh-export
```

---

## 📡 Main Backend API Routes

Configured in `backend/config/urls.py`:

| Prefix | Purpose |
|---|---|
| `/api/auth/` | Parent sign-up, login, account & token endpoints |
| `/api/profiles/` | Child profiles CRUD and active age group |
| `/api/lessons/` | Categories, lessons, and 3D character asset metadata |
| `/api/questions/` | Interactive quiz questions & answer submission |
| `/api/` | Cloud progress sync, lesson completions, game results |
| `/api/gamification/` | Coin balance, transactions, Adventure levels, wallet shop unlocks |
| `/api/rewards/`, `/api/stories/`, `/api/rhymes/`, `/api/creative/`, `/api/personalization/`, `/api/parent/` | Badges, stories, rhymes, coloring templates, avatar shop, parent controls |
| `/api/tts/audio.mp3` | Backend TTS audio proxy for web playback |

---

## 📦 Building for Android & iOS

Release builds (`preview` and `production` in `app.config.js`) require **HTTPS** `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_MEDIA_URL` environment variables (or EAS Secrets).

### Recommended: Expo EAS Build (Android + iOS)

```bash
npm install -g eas-cli
eas login

# Set release backend/media URLs in EAS
eas secret:create --name EXPO_PUBLIC_API_URL --value https://your-api-domain.com/api
eas secret:create --name EXPO_PUBLIC_MEDIA_URL --value https://your-api-domain.com/media

# Internal testing builds (Android APK + iOS internal build)
eas build --platform all --profile preview

# Store release builds (Android .aab + iOS .ipa)
eas build --platform all --profile production
```

### Faster test APK for ARM64 phones

Use `eas build --platform android --profile preview-fast` for a cloud APK.
It inherits the preview environment. On Windows with the generated Android
project and release environment variables set, run `npm run apk:fast` from
the project root. The local command reuses Gradle outputs and writes to
the same release APK path as the command below. Avoid cleaning between builds.

Both shortcuts target only `arm64-v8a` and skip code and resource shrinking.
Use the regular preview build for 32-bit devices and final release checks.

### Local Android Release APK (Testing)

`plugins/withSmallAndroidApk.js` and `android/gradle.properties` build dual-ABI binaries (`armeabi-v7a` + `arm64-v8a`) so both 32-bit and 64-bit Android phones are supported:

```powershell
# PowerShell example from project root
cd android
$env:EXPO_PUBLIC_API_URL="https://your-api-domain.com/api"
$env:EXPO_PUBLIC_MEDIA_URL="https://your-api-domain.com/media"
$env:EXPO_PUBLIC_SUPPORT_EMAIL="support@your-domain.com"
.\gradlew.bat assembleRelease
```

Output APK: `android/app/build/outputs/apk/release/app-release.apk` *(signed with debug keystore when built locally via Gradle; use EAS `production` or a dedicated release keystore for Google Play Store).*

---

## 📄 License

This project is licensed under the **MIT License**. Free and open-source for parents, educators, and children worldwide.
