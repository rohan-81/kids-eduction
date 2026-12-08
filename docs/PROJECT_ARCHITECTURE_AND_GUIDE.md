# KidsZone: Architecture & Developer Guide

This guide explains where everything lives in the `kids-eduction` repository, how each feature works from screen to server, and the rules that keep the app safe and consistent. Every path, route, endpoint and command below was checked against the code on `main` in December 2026. The main flows were also exercised live in a browser.

**Contents**

1. [Project overview & tech stack](#1-project-overview--tech-stack)
2. [Screen & route map (`app/`)](#2-screen--route-map-app)
3. [Frontend architecture (`src/`)](#3-frontend-architecture-src)
4. [Backend architecture (`backend/`)](#4-backend-architecture-backend)
5. [End-to-end workflows](#5-end-to-end-workflows)
6. [Design system, engineering & quality rules](#6-design-system-engineering--quality-rules)
7. [Quick start, commands & deployment](#7-quick-start-commands--deployment)

---

## 1. Project overview & tech stack

KidsZone is a learning app for children aged 2–8 in **Gujarati, Hindi and English**. Children trace letters, learn numbers, maths, English, science and general knowledge, play quiz games, listen to rhymes and stories, draw and colour, collect stickers, grow a virtual garden and follow an adventure map. Parents get a protected dashboard with progress reports, child profiles and screen-time controls.

There are two halves:

| Part | Folder | What it is |
|---|---|---|
| App | repository root (`app/`, `src/`) | One Expo / React Native codebase that builds for Android, iOS and the web |
| API | `backend/` | Django REST Framework service for accounts, child profiles, content, cloud sync and media |

The app works without an account (**Guest mode**, everything stays on the device) and without a network (bundled content plus an offline media pack). Signing in as a parent adds cloud sync across devices.

### Frontend stack (`package.json`)

| Package | Version | Used for |
|---|---|---|
| `expo` | ^58.0.0 | Build tooling and native module runtime |
| `react-native` | 0.88.0 | UI runtime (New Architecture enabled in `app.json`) |
| `react` / `react-dom` | 19.3.0 | UI library |
| `react-native-web` | ^0.21.2 | Web build |
| `typescript` | ~6.0.3 | Type checking (`strict: true` in `tsconfig.json`) |
| `expo-router` | ~58.0.26 | File-based routing from `app/` (typed routes enabled) |
| `expo-image` | ~58.0.18 | All images, with memory and disk caching |
| `expo-audio` | ~58.0.10 | Audio playback (rhymes, TTS clips, sound effects) |
| `expo-speech` | ~58.0.3 | On-device text-to-speech |
| `expo-file-system` | ~58.0.11 | Offline content pack and TTS clip cache |
| `react-native-svg` | 15.16.0 | Vector art (`Art3D`), glyph icons, tracing canvas |
| `@react-native-async-storage/async-storage` | 2.2.0 | All local persistence |
| `fflate` | ^0.8.3 | Unzipping the offline content pack |
| `jest` + `ts-jest` | ~29.7.0 / ^29.4.14 | Unit and behaviour tests |
| `eslint` + `@typescript-eslint/*` + `eslint-plugin-react-hooks` | ^9.39.5 / ^8.73.0 / ^7.1.1 | Linting |

`app.json` names the app `KidsZone` (slug `kidszone`, scheme `kidszone`, portrait). It sets Android/iOS id `com.kidszone.learning` and loads the plugins `expo-router`, `expo-asset`, `expo-font`, `expo-status-bar` and `expo-image`.

### Backend stack (`backend/requirements.txt`)

| Package | Version | Used for |
|---|---|---|
| `Django` | >=5.0,<6.0 | Web framework and ORM |
| `djangorestframework` | >=3.14.0 | REST API, **token authentication** (`rest_framework.authtoken`), throttling |
| `django-cors-headers` | >=4.3.0 | CORS allow-list for the web build |
| `dj-database-url` + `psycopg2-binary` | >=2.1.0 / >=2.9.9 | PostgreSQL in production via `DATABASE_URL`; SQLite locally |
| `whitenoise` | >=6.6.0 | Static files |
| `gunicorn` | >=21.2.0 | Production WSGI server |
| `Pillow` | >=10.0.0 | Image fields |
| `python-dotenv` | >=1.0.0 | Loads `backend/.env` |

---

## 2. Screen & route map (`app/`)

Expo Router turns every file in `app/` into a route. `app/_layout.tsx` wraps all screens. It provides:

- **`AppProvider`:** global state.
- **Screen-wellness overlay:** the screen-time and eye-care overlay.
- **`GlobalAudioRouteWatcher`:** stops all speech, rhymes, animal sounds and background music on every route change and when the app goes to the background.
- **Startup work:** installs the offline content pack, warms up the backend and prefetches 3D art.

### Boot, onboarding & authentication

| Route | File | Purpose |
|---|---|---|
| `/` | `app/index.tsx` | Animated splash that decides where to go (see below). Uses `contentPackService`, `checkInternetAvailable` |
| `/setup` | `app/setup.tsx` | First-launch download of the offline media pack (native only), with a language pill |
| `/offline-warning` | `app/offline-warning.tsx` | Shown when there is no session and no network; offers Guest mode |
| `/onboarding` | `app/onboarding.tsx` | Intro slides before sign-in |
| `/login` | `app/login.tsx` | Parent sign-in, or "play as guest" (opens `GuestNameModal`). Errors are localised by `authErrorTranslators` |
| `/register` | `app/register.tsx` | Parent sign-up with the first child's details |
| `/language` | `app/language.tsx` | Choose Gujarati, Hindi or English |

`/` routes as follows:

1. On native, if the offline pack isn't installed, go to `/setup`.
2. Otherwise, a signed-in parent or a guest goes to `/home`.
3. Otherwise, if the device is online, go to `/login`.
4. Otherwise, go to `/offline-warning`.

### Home & account

| Route | File | Purpose |
|---|---|---|
| `/home` | `app/home.tsx` | Dashboard assembled from `src/components/home/*`: header, hero, subject cards, quick buttons, featured games, adventure banner, sticker-scene banner, daily mystery box, mascot guide |
| `/menu` | `app/menu.tsx` | Full activity menu (games arcade, creative tools and more) |
| `/profile` | `app/profile.tsx` | Child profile: edit name, switch class or age group, avatar |
| `/avatar` | `app/avatar.tsx` | Avatar studio: buy and equip hats or accessories with coins (`spendCoins`) |
| `/settings` | `app/settings.tsx` | Sound, voice, language and screen-time settings; sensitive changes behind `ParentGateModal`. Uses `screenWellnessService` |
| `/about`, `/help` | `app/about.tsx`, `app/help.tsx` | About page, FAQ and support |

### Subjects, lessons & tracing

| Route | File | Purpose |
|---|---|---|
| `/subjects` | `app/subjects.tsx` | Subject picker (languages, maths, English, science, GK) filtered by age group |
| `/lessons` | `app/lessons/index.tsx` | Lesson grid for one category, with topic tabs (vowels/consonants, number ranges, tables), Ghadiya (times-table) view and patterns |
| `/lessons/[id]` | `app/lessons/[id].tsx` | One lesson: big symbol, 3D visual (`Lesson3DVisuals`, `MathCardVisuals`, `GKCardVisuals`), audio, **tracing** (`TracingCanvas`), previous/next (`LessonActionSection`), coins for stars |
| `/classes` | `app/classes.tsx` | Choose the child's class or age tier |
| `/worksheets` | `app/worksheets.tsx` | Printable pencil-practice worksheets |
| `/progress` | `app/progress.tsx` | Child progress report (guests see their on-device progress plus a sign-up note) |

### Games

| Route | File | Purpose |
|---|---|---|
| `/games` | `app/games/index.tsx` | Games hub. Guests get `GUEST_DAILY_GAMES_MAX` (5) finished games per day, and 2-player duel opens a sign-up prompt from here (see [§5.1](#51-authentication-guest-mode--multiple-profiles)) |
| `/games/[type]` | `app/games/[type].tsx` | One runner for every quiz `GameType` (see list below), with stars, coins and a victory popup |
| `/games/duel` | `app/games/duel.tsx` | Two-player quiz duel on one device (`duelRound.ts`) |
| `/shopgame` | `app/shopgame.tsx` | Shopping and money game with rupee coins and notes |
| `/wordbuilder` | `app/wordbuilder.tsx` | Tap letters in order to build a word |
| `/challenge` | `app/challenge.tsx` | Randomised challenge test (`challengeData.ts`) |

The `[type]` route accepts these game types (`GameType` in `src/types/index.ts`):

`find-letter`, `picture-matching`, `counting`, `memory-match`, `missing-letter`, `colors-shapes`, `listen-choose`, `balloon-pop`, `math-quiz`, `picture-puzzle`, `find-object`, `logic-reasoning`, `odd-one-out`.

Questions come from the API (`/api/questions/game-questions/`) when online, with `src/data/gamesData.ts` as the bundled fallback.

### Rhymes & stories

| Route | File | Purpose |
|---|---|---|
| `/rhymes` | `app/rhymes.tsx` | Rhyme studio: song tiles, stage with karaoke lyrics, play/pause through `rhymeAudioService`. Data from `/api/rhymes/` or `rhymesData.ts` |
| `/stories` | `app/stories.tsx` | Storybook shelf, reader with word highlighting (`WordGlowReader`), and narration. The **Magic Story** banner only shows a "Coming Soon" message for now: the generator (`MagicStoryWizard`, `magicStoryGenerator.ts`) is in the code but not reachable. Art from `storyArt.ts` / `StoryIllustration` |

### Creative

| Route | File | Purpose |
|---|---|---|
| `/drawing` | `app/drawing.tsx` | Drawing studio with shape-tracing guides (`shapeTracingEngine.ts`, `drawingShapes.ts`) and star ratings |
| `/coloring` | `app/coloring.tsx` | Colouring book (`/api/creative/coloring/` or `coloringTemplates.ts`) |

### Stickers, garden, adventure & daily activities

| Route | File | Purpose |
|---|---|---|
| `/stickers` | `app/stickers.tsx` | Sticker album (buy locked stickers with coins) and **Scene Maker** (`StickerSceneMaker`: place, resize and speak stickers on scenes; buy scene backdrops) |
| `/garden` | `app/garden.tsx` | Virtual garden: plant seeds, water, bloom (bonus coins), **Magic Garden coin shop** (`gardenShop.ts`: water, seeds, sunshine boosts, decorations) |
| `/adventure` | `app/adventure.tsx` | 50-level adventure map (`adventureLevels.ts`, `/api/gamification/levels/`) with world gates and level rewards; open to guests and signed-in families |
| `/missions` | `app/missions.tsx` | Daily missions with a reward chest |
| `/calendar_habits` | `app/calendar_habits.tsx` | Seasons, calendar and daily-habit lessons with small coin rewards |

### Rewards & certificates

| Route | File | Purpose |
|---|---|---|
| `/rewards` | `app/rewards.tsx` | Badges (`badgesData.ts`, `/api/rewards/badges/`) |
| `/certificate` | `app/certificate.tsx` | Milestone certificates (`certificatesData.ts`). The name is the child's (`resolveChildName` in `childName.ts`), never the parent's account name, and can't be typed on this screen. PNG download through `certificateDownload.ts` |

### Parents zone

| Route | File | Purpose |
|---|---|---|
| `/parents` | `app/parents.tsx` | Behind a parent gate. Account and cloud-sync card, child overview, **child profile switcher** (add, rename, delete), metrics, subject mastery, game performance, screen-time and eye-care settings, worksheets, parenting tips, report-card modal, reset progress |
| `/parent` | `app/parent/index.tsx` | Alias that re-exports `/parents` |

---

## 3. Frontend architecture (`src/`)

```
src/
├── context/       AppContext: global state and sync orchestration
├── services/      I/O: storage, API, auth, audio, media packs, screen time
├── data/          Bundled offline content (lessons, games, stories, rhymes …)
├── components/    UI: design system, home sections, story, stickers, art
├── utils/         Pure helpers: merging, tracing, images, language, gates
├── theme/         Fun Kingdom design tokens
├── localization/  gu / hi / en strings
└── types/         Shared app types and API payload types
```

### `src/context/AppContext.tsx`: global state

`AppProvider` is the single source of truth that screens read through `useApp()`. It holds:

- **Preferences:** `language`, `ageGroup`, `soundEnabled`, voice gender, rate and pitch, onboarding and tutorial flags.
- **Identity:** `currentUser`, `authToken`, `session`, `isAuthenticated`, `isGuest`, `activeProfileId`, `switchProfile`, `continueAsGuest`, `login`, `registerUser`, `logoutUser`.
- **Progress:** `progress`, plus the only sanctioned ways to change it:

  | Function | What it does |
  |---|---|
  | `completeLesson` | Marks a lesson complete; awards stars and coins once |
  | `recordScore` | Saves a game score and reports it once to the backend |
  | `updateProgress` | Saves any other progress change |
  | `addCoins` | Adds coins |
  | `spendCoins(amount, grant?)` | Deducts coins and saves the purchase in the same write |
  | `recordWrongAnswer`, `clearWrongAnswer` | Keeps the list of wrong answers for review |
  | `resetProgress`, `resetAll` | Clears progress for the child or the whole app |

- **Speech:** `speak`, `stopSpeaking`, and `t()` for translations.
- **Sync orchestration:**
  - After a signed-in change it calls `backendService.syncAllProgressWithCloud`.
  - When the server answers, it reconciles with `mergeServerProgress`, `mergeServerAvatar` and `mergeServerShopUnlocks`.
  - A profile *epoch* counter drops late responses that arrive after a profile switch.

### `src/services/`: side effects and I/O

| File | Responsibility |
|---|---|
| `storageService.ts` | All AsyncStorage persistence. Progress is keyed per user and profile (`@kidszone_progress_user_<id>…`; `@kidszone_progress` for guests). `mutateProgress()` runs read-modify-write steps one at a time through a queue, so `addCoins`, `markLessonCompleted` and `spendCoins` can't overwrite each other. Defines `DEFAULT_PROGRESS` |
| `backendService.ts` | Profiles and progress sync. **Guests never call the server.** Profile edits made offline are queued in a persisted outbox (`@kidszone_profile_outbox`) and replayed in order. Pending resets are retried until acknowledged. `syncAllProgressWithCloud` builds the `POST /api/sync/` payload. `getDeviceId()` returns a random per-install id |
| `apiService.ts` | Typed fetch wrappers for content endpoints (lessons, questions, stories, rhymes, stickers, badges, levels) and mappers that merge server rows onto bundled data (`mapBackendLesson`, `mergeLesson`, …). Also `warmUpBackend()` |
| `apiConfig.ts` | Resolves the API base URL: HTTPS and `EXPO_PUBLIC_API_URL` required in production; same host on web during development |
| `authService.ts` | Register, login, logout, token storage and `onLogout` listeners |
| `sessionService.ts` | Persists the signed-in session (`@kidszone_auth_session`) and clears it on logout |
| `audioService.ts` | Speech for the whole app (see [§5.3](#53-audio--privacy-safe-tts-pipeline)): web and native paths, the TTS clip cache, word-boundary events for highlighting, story narration, and **name masking** (`setPrivateNames`, `maskPrivateNames`) |
| `rhymeAudioService.ts` | Rhyme playback (play, pause, stop, progress) |
| `soundEffects.ts` | Pops, cheers, animal sounds, background music |
| `promptAudioMap.ts` | Table of pre-recorded prompt clips (`PROMPT_AUDIO_MAP`, `WEB_PROMPT_AUDIO_MAP`); currently empty, so speech always uses TTS |
| `contentPackService.ts` | Downloads `content_pack_v2.zip` from `<media>/` (the server builds it from the media files on first request, see `backend/config/content_pack.py`; the zip is not kept in git), unzips it with `fflate` into document storage, and points `remoteAssets` at it for fully offline media |
| `assetPrefetchService.ts` | Warms the `expo-image` disk cache with every remote 3D render, once per asset version |
| `screenWellnessService.ts` | Daily screen-time limit, usage counters, eye-care breaks, lock state |
| `nativeModules.ts` | Safe loaders for optional native modules (audio, file system) so Expo Go and web degrade gracefully |

### `src/data/`: bundled offline content

| File | Content |
|---|---|
| `lessons.ts` | Master lesson list `LESSONS` (combines the subject files below), `getLessonDisplayLabels`, `getLessonAudio` |
| `lessonsEnglish.ts`, `lessonsMath.ts`, `lessonsScience.ts`, `lessonsGK.ts` | Subject lesson sets |
| `categories.ts` | `CATEGORIES`: the subject and category catalogue |
| `gamesData.ts` | `GAME_QUESTIONS` for every game type, `PUZZLE_PICTURES` |
| `challengeData.ts` | Challenge-test question bank |
| `patternsData.ts` | Pattern puzzles |
| `storiesData.ts` | Stories with scenes and morals |
| `rhymesData.ts` | Bundled rhymes (the API takes precedence when online) |
| `coloringTemplates.ts` | Colouring outlines |
| `stickersData.ts` | Sticker catalogue, scenes, starter unlocks |
| `badgesData.ts` | Badge definitions |
| `certificatesData.ts` | `CERTIFICATE_MILESTONES`, `evaluateEarnedCertificates`, `buildCertificateSerial` |
| `adventureLevels.ts` | The 50 adventure levels |

`npm run export:data` exports this data to `backend/data_exports/kidszone_data.json` so the backend can import the same content (see [§7](#7-quick-start-commands--deployment)).

### `src/components/`: UI

| Folder / file | Contents |
|---|---|
| `clay/` | Design-system primitives: `ClayButton` (tones, sizes 52/56/60px, label weight 500), `ClayCard`, `ImageFrame`, `ProgressRing` |
| `fun/` | `KidIcons` (`<Glyph>` SVG icon set), `ParentGate` (`ParentGateModal`), `KidModal`, `KidDialog`, `GameMeters`, `SpeechBubble`, `FloatingSparkles`, `CornerRibbon` |
| `common/` | `AppGlobalBackground`, `Remote3DImage` (expo-image with disk cache and fallback), `HorizontalScrollRow` (horizontal carousel that also stays a row on web), `GuestNameModal`, `GuestLimitationModal`, `GuestGameGate` (`useGuestGameGate`: the 5-games-a-day gate), `KidsDatePickerModal`, `WordGlowReader`, `KidsMicrophonePractice`, `ConfettiCelebration`, `GoldCoinIcon`, `SkeletonCard`, `Bouncy3DButton` |
| `home/` | Home sections: `HomeHeader`, `HomeHeroDashboard`, `HomeSubjectCardsGrid`, `HomeQuickFourButtons`, `FeaturedGamesSection`, `FeatureCards`, `HomeAdventureMapBanner`, `HomeStickerSceneBanner`, `DailyMysteryBox` / `DailyMysteryModal`, `LanguageSpotlightTutorial`, `ClayPressCard`, `StoryBookIcon` |
| `stickers/` | `StickerSceneMaker` |
| `story/` | `MagicStoryWizard`, `StoryIllustration` |
| `art3d/` | `Art3D.tsx` (vector "clay toy" art drawn in SVG), `ContentArt.tsx` (`EmojiArt`: emoji ids mapped to 3D art) |
| Top-level | `BottomNav`, `Header`, `TracingCanvas`, `Lesson3DVisuals`, `MathCardVisuals`, `GKCardVisuals`, `PatternCardVisuals`, `GhadiyaTableView`, `LessonActionSection`, `MascotGuide`, `SubjectBadgeIcons`, `AudioSpeakerButton`, `ScreenWellnessOverlay`, `AppIcon`, `AuthIcons`, `PastelButton` / `PastelCard` / `PurpleGradientButton` (older button styles; `PastelButton` renders through `ClayButton`) |

### `src/utils/`: pure helpers (most are unit-tested)

| Area | Files |
|---|---|
| Sync & coins | `progressMerge.ts`: `mergeServerProgress` (counter-mode coin merge), `lifetimeEarnedCoins`, `guestCoinCarryOver`, `mergeServerShopUnlocks`, `mergeServerAvatar` |
| Safety | `parentGate.ts` (12–19 × 3–9 question, 3 tries then a 30 s lockout that survives a restart), `guestLimits.ts` (counts a guest's finished games per day; enforced by `GuestGameGate.tsx`), `childName.ts` (whose name to show) |
| Images & media | `imageHelper.ts` (bundled `.webp` art registries such as `GAME_3D_ART` and pattern art), `remoteAssets.ts` (`characterAsset()` builds `<media>/characters/<key>.webp?v=…`; `resolveOfflineMediaSource` switches to the offline pack), `animalRenders.ts`, `natureRenders.ts`, `extraRenders.ts`, `rhymeRenders.ts` (generated registries; don't edit by hand), `storyArt.ts`, `avatarHelper.ts` |
| Handwriting & tracing | `tracingEngine.ts`, `characterStrokeData.ts`, `strokeData/`, `shapeTracingEngine.ts`, `drawingShapes.ts` |
| Language | `languageData.ts` (Gujarati/Hindi digits, number names, `formatNumberDigits`), `nameTransliterator.ts` (`formatChildName` across the three scripts), `phonicsData.ts`, `speechHelper.ts`, `feedbackSpeech.ts`, `emojiLabel.ts`, `authErrorTranslators.ts` |
| Learning flow | `ageDetailHelper.ts` (age-tier lesson adaptation and filtering), `lessonNavigation.ts`, `resumeLesson.ts`, `gameRound.ts`, `duelRound.ts`, `magicStoryGenerator.ts`, `storyMeta.ts` |
| Shops & scenes | `gardenShop.ts` (supply offers and decorations), `stickerSceneStory.ts` (scene themes, sticker scale limits, sticker effects) |
| Certificates | `certificateDownload.ts` (PNG certificate rendering) |
| Platform | `navigationHelper.ts` (`useSafeRouter` blocks double-tap navigation), `networkCheck.ts`, `responsive.ts` (`useResponsiveLayout`), `webStyle.ts`, `runtime.ts` |

### `src/theme/` and `src/localization/`

- **`theme/kidTheme.ts`:** the "Fun Kingdom" design system.
  - **Tones:** `kidTones` gives each tone a `fill`, `edge` (3D lip), `text`, `onFill` (label colour on the fill) and `tint`. Every `onFill` reaches WCAG AA on its fill, which is why sky, sun and mint use dark text.
  - **Other tokens:** `kidPalette`, `kidRadii`, `kidSizes` (buttons 52/56/60px), and the helpers `clayShadow()` and `claySurface()` (warm `#784820` shadows).
- **`theme/colors.ts`:** older tokens aligned to the 60-30-10 palette: 60% warm cream canvas, 30% white surfaces, 10% candy accents.
- **`theme/spacing.ts`, `theme/typography.ts`:** spacing, radii, shadows, and the font stack (Inter plus Noto Sans Gujarati and Devanagari).
- **`localization/`:** `gu.json`, `hi.json` and `en.json`, plus `index.ts` (`translations`, `getTranslation`), exposed as `t()` from `AppContext`. Most screens also use inline `gu`/`hi`/`en` objects for short labels.

### `src/types/`

- **`index.ts`:** app domain types (`UserProgress`, `LessonItem`, `GameType`, `GameQuestion`, `ChildProfile`, …).
- **`api.ts`:** exact request and response shapes for the backend, including `CloudSyncPayload` and `CloudSyncResponse`.
- **`global.d.ts`:** typed web globals.

---

## 4. Backend architecture (`backend/`)

`backend/config/` holds `settings.py`, `urls.py` and WSGI. Every API route is listed below, grouped by Django app. All of them are mounted from `config/urls.py`.

### Django apps, models and endpoints

| App | Models (what they store) | Endpoints | Access |
|---|---|---|---|
| `accounts` | Django `User` and DRF `Token` | `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/logout/`, `GET /api/auth/me/`, `GET /api/auth/session/` | register and login are public (throttled); the rest need a token |
| `child_profiles` | `ChildProfile`: parent, nickname, age group, avatar, gender, language, daily goal, `pin_code` (hashed), active flag | `/api/profiles/` (list, create), `/api/profiles/<id>/` (read, update, delete) | Parent only, scoped to their own children |
| `lessons` | `Category`, `Lesson` (`stable_id`, symbol, example word/image, audio prompt …), `CharacterAsset` (3D render registry) | `/api/lessons/`, `/api/lessons/<pk>/`, `/api/lessons/by-slug/<stable_id>/`, `/api/lessons/categories/[<slug>/]`, `/api/lessons/assets/[<asset_key>/]`, `/api/lessons/animal-audio/<key>/` | Public read |
| `questions` | `Question`: game and quiz questions with options and correct answer | `/api/questions/`, `/api/questions/<pk>/`, `/api/questions/game-questions/`, `POST /api/questions/submit/` | Public read; answer checking is public |
| `progress` | `LessonProgress`, `GameResult`, `DailyActivity` | `POST /api/sync/` (**CloudSyncView**); `/api/progress/lessons/`, `/api/progress/games/`, `/api/progress/activity/` (plus the older `/api/progress/` and `/api/game-results/` paths) | Parent only |
| `gamification` | `ChildWallet` (coins, stars, earning bucket, `shop_unlocks`), `CoinTransaction` (ledger with `device_id`), `DeviceCoinCounter` (per-device lifetime spent/earned), `DailyStreak`, `AdventureLevel`, `ChildAdventureProgress`, `LuckySpinHistory` | `/api/gamification/wallet/<child_id>/`, `/streak/<child_id>/`, `/spin/<child_id>/`, `/levels/[<level_number>/]` | Wallet, streak and spin: parent only. Levels: public read |
| `rewards` | `Badge`, `Sticker`, `Reward` (earned badges and **certificates**; `POST` refuses `reward_type='certificate'`, only the sync view awards those) | `/api/rewards/` (child rewards), `/api/rewards/badges/[<slug>/]`, `/api/rewards/stickers/[<slug>/]` | Rewards: parent only. Badges and stickers: public read |
| `rhymes` | `Rhyme`: trilingual titles and lyrics, audio URL, cover | `/api/rhymes/[<slug>/]` | Public read |
| `stories` | `Story`, `StoryScene`: trilingual text, illustration, audio prompt | `/api/stories/[<slug>/]` | Public read |
| `creative` | `ColoringTemplate`, `Worksheet` | `/api/creative/coloring/[<slug>/]`, `/api/creative/worksheets/[<slug>/]` | Public read |
| `personalization` | `AvatarItem`, `ChildAvatar` (equipped items, `unlocked_items`), `GardenPlant` | `/api/personalization/avatar/<child_id>/`, `/purchase/<child_id>/`, `/items/[<item_id>/]`, `/plants/[<pk>/]` | Avatar, purchase and plants: parent only. Items: public read |
| `parent_controls` | `ScreenTimeSetting`, `ScreenTimeLog`, `WrongAnswerLog` | `/api/parent/screen-time/settings/<child_id>/`, `/screen-time/log/<child_id>/`, `/wrong-answers/[<pk>/]` | Parent only |
| `config` | Settings, URL routing, cached `/media/` serving | `/api/tts/`, `/api/tts/audio.mp3` (TTS proxy), `/media/<path>`, `/admin/` | TTS: public, throttled |

Management commands:

| Command | Purpose |
|---|---|
| `lessons/management/commands/import_all_data.py` | Imports all bundled content into the database. Options `--dry-run` and `--refresh-export` (re-runs the TypeScript export first) |
| `lessons/management/commands/seed_data.py` | Seeds initial data |
| `rewards/management/commands/import_stickers.py` | Imports stickers |
| `rhymes/management/commands/import_rhymes.py` | Imports rhymes |

### Security & permission rules

- **Parent scoping.**
  - Every private view resolves the child through `child_profiles.utils.resolve_child_profile(request, child_id)`. It returns the child only if it belongs to `request.user`, and returns `None` for guests and for foreign, unknown or malformed ids.
  - Querysets filter on `child_profile__parent=request.user`.
  - `accounts/test_endpoint_security.py` fails the build if a new `/api/` route isn't classified as public or private, and checks that every private route returns 401 without a token.
- **Defaults.** DRF uses token and session authentication, with `IsAuthenticatedOrReadOnly` as the default permission. Content views are explicitly `AllowAny` (read-only).
- **PINs.** `ChildProfile.pin_code` stores a Django password hash, never the PIN itself; `check_pin()` verifies it.
- **Rate limits.** `anon` 300/min, `user` 600/min, `login` 10/min, `register` 5/min, `tts` 60/min. Each can be overridden with `DJANGO_THROTTLE_*`.
- **Production settings** (`config/settings.py`):
  - `DEBUG` is off unless `DJANGO_DEBUG` is set.
  - With DEBUG off, the app refuses to start without `DJANGO_SECRET_KEY`.
  - Without DEBUG, `ALLOWED_HOSTS` is empty unless configured.
  - CORS is limited to `DJANGO_CORS_ALLOWED_ORIGINS` (or `CORS_ALLOWED_ORIGINS`).
  - When DEBUG is off: SSL redirect, HSTS, secure cookies, `X_FRAME_OPTIONS = 'DENY'` and nosniff.
- **Untrusted sync input.**
  - Sync input is bounds-checked: `MAX_LESSONS_PER_SYNC` 500, `MAX_COINS`, string length caps, device-id sanitising.
  - Coins a device reports are capped by a time-based earning allowance.
  - Stars are capped by `_star_ceiling`: real lessons, games and adventure levels, plus a daily allowance for rewards only the device sees (mystery box, missions, drawing).
  - Lesson ids are checked against the real catalogue (`lessons/catalog.py`: lessons, stories and rhymes from the content export or the database). Unknown ids are stored but earn no coins, stars or certificates, and are not sent back to the app.
  - Known limit: the server can't tell whether a child really did a *real* lesson, so a parent with API skills can still report genuine lesson ids.
  - Shop unlock lists are sanitised and bounded.
  - Only a JSON `true` triggers `is_reset`.
- **TTS proxy.** `lang` must be `gu`, `hi` or `en`. Text is capped at 190 characters, upstream errors aren't echoed back, and responses are cached in memory.

---

## 5. End-to-end workflows

### 5.1 Authentication, guest mode & multiple profiles

```mermaid
flowchart TD
    A["App start: app/index.tsx"] --> B{"Native and offline pack missing?"}
    B -- yes --> S["/setup: download content pack"]
    B -- no --> C{"Signed in or guest?"}
    C -- yes --> H["/home"]
    C -- no --> D{"Online?"}
    D -- yes --> L["/login"]
    D -- no --> O["/offline-warning"]
    L -- "Play as guest" --> G["GuestNameModal: name, age, avatar"]
    O -- "Play as guest" --> G
    G --> GP["backendService.setGuestProfile: local only"]
    GP --> H
    L -- "Parent login or register" --> T["authService: token + sessionService"]
    T --> P["backendService.getProfiles: GET /api/profiles/"]
    P --> H
    H --> SW["Parents zone: add, rename, delete or switch child"]
    SW --> Q{"Request delivered?"}
    Q -- yes --> SRV["/api/profiles/ updated"]
    Q -- "no: offline, timeout, 5xx, 429" --> OB["Outbox @kidszone_profile_outbox"]
    OB -- "replayed in order before next refresh" --> SRV
```

- **Guests:** profiles and progress live only on the device; the server never sees them. Guests can see certificates but not download or print them.
- **Guest game limit:** 5 finished games a day, shared by `/games/[type]`, `/games/duel`, `/wordbuilder` and `/shopgame` through `useGuestGameGate`.
  - A game counts when its round ends: a quiz, memory or duel round, a solved jigsaw, a correct shop checkout, or the first word solved in a pass through the Word Builder list.
  - The limit is checked when a game opens and before a replay, so a round in progress is never cut off. The next start opens `GuestLimitationModal` with `limitType="games"`.
  - Signed-in families are never limited.
- **Creating an account from Guest mode** carries over the guest's progress: stars, coins, lessons, badges, avatar, stickers, scene backdrops, garden decorations and plants.
- **Each child profile** has its own progress key, so children on one device never share coins or lessons. Switching profiles bumps an epoch counter, so a sync response that arrives late can't overwrite the newly active child.

### 5.2 Progress, coins & milestone certificates

```mermaid
sequenceDiagram
    participant UI as Screen (lesson, game, shop)
    participant CTX as AppContext
    participant ST as storageService (AsyncStorage)
    participant BS as backendService
    participant API as POST /api/sync/ (CloudSyncView)
    participant DB as Wallet, DeviceCoinCounter, Reward

    UI->>CTX: completeLesson / recordScore / addCoins
    CTX->>ST: mutateProgress (queued read-modify-write)
    UI->>CTX: spendCoins(cost, grant)
    CTX->>ST: deduct coins + coinsSpentTotal + grant item (one write)
    CTX->>BS: syncAllProgressWithCloud (signed-in parents only)
    BS->>API: lessons, wallet{coins, spent_total, earned_total, device_id}, shop_unlocks, streak, avatar
    API->>DB: apply this device's new spend once (ledger)
    API->>DB: credit new earnings within the earning bucket
    API->>DB: union shop_unlocks, evaluate certificates from server progress
    API-->>BS: authoritative wallet, counters, lessons, certificates, shop_unlocks
    BS-->>CTX: server state
    CTX->>ST: mergeServerProgress + mergeServerAvatar + mergeServerShopUnlocks
```

**Coins on the device**

- Each device tracks `coins`, `coinsSpentTotal` (lifetime spend) and `coinsBaseline`. The baseline is the starter allowance plus every balance change adopted from the server.
- Lifetime earnings are therefore `coins + coinsSpentTotal − coinsBaseline` (`lifetimeEarnedCoins`).
- A shop purchase (garden, stickers, scene backdrops, avatar items) deducts coins and saves the unlocked item in **one** write, so the app closing mid-purchase can't charge without unlocking.

**Coins on the server** (`progress/views.py`)

- Each `(child, device_id)` has a `DeviceCoinCounter`. Only growth in a device's counters is applied, so resending a sync changes nothing. Offline spending on two devices is summed rather than one overwriting the other.
- New earnings are capped by a **token bucket** on `ChildWallet`: 1,200 coins/hour, up to 3,000 at once, plus 60 for each lesson newly completed on the server.
  - Only what was credited is acknowledged in the device's earned counter. The rest stays visible on the device and is credited by later syncs, including a guest's balance at sign-up.
  - A lesson adds to the allowance only if its id is in the real catalogue.
- A reset clears the ledger and counters and sets the balance to at most the 50-coin starter.
- **A device's first sync** has no counter to compare with, so gross totals (balance plus everything spent) are compared instead. A stale balance can't bring back coins spent on other devices.
- **Older apps** send no `device_id`. They share one account-wide spend total, which the server returns to them, and their first sync after an upgrade starts from it, so nothing is charged twice.

**Certificates**

- The server computes certificates from stored progress with real lesson ids only (`_evaluate_and_store_certificates`) and stores them as `Reward` rows with `reward_type='certificate'` and a serial number.
- The milestones are `cert-first-steps` (5 lessons), `cert-gu-varnamala` (10 Gujarati), `cert-en-alphabet` (10 English), `cert-numbers-math` (10 maths), `cert-games-champion` (5 games or adventure level 3) and `cert-all-round` (25 lessons and 25 stars).
- The client evaluates the same rules offline (`certificatesData.ts`) and adopts the server's records when it syncs.

**Shop unlocks.** `ChildWallet.shop_unlocks` keeps the union of stickers, scene backdrops and garden decorations bought on any device, so an item bought on one device appears on the others.

### 5.3 Audio & privacy-safe TTS pipeline

```mermaid
flowchart TD
    A["audioService.speak(text, lang)"] --> B["Stop previous speech; detect script; normalise text"]
    B --> C{"Platform"}
    C -- web --> W1{"Bundled clip in WEB_PROMPT_AUDIO_MAP?"}
    W1 -- yes --> WP["Play bundled clip"]
    W1 -- no --> W2{"Browser has a matching voice?"}
    W2 -- yes --> WS["Web Speech Synthesis (on device)"]
    W2 -- no --> M["maskPrivateNames(text)"]
    C -- native --> N1{"Voice = female (high fidelity)?"}
    N1 -- no --> NS["expo-speech (on device)"]
    N1 -- yes --> N2{"Bundled clip in PROMPT_AUDIO_MAP?"}
    N2 -- yes --> NP["Play bundled clip"]
    N2 -- no --> M
    M --> PX["GET /api/tts/audio.mp3 (backend proxy, lang allow-list, 190-char cap, throttled)"]
    PX --> CACHE["Native: cache mp3 in cache dir (tts_lang_hash.mp3)"]
    CACHE --> PLAY["Play with expo-audio"]
    PLAY -- "error or timeout" --> NS
```

- **Privacy.**
  - `AppContext` registers the child's and parent's names with `audioService.setPrivateNames()`.
  - `maskPrivateNames()` replaces them (Latin, Gujarati and Hindi forms, whole words) with a neutral word **before any text leaves the device**.
  - On-device speech isn't masked, because nothing leaves the device.
- **Fallback.** When the proxy or player fails, speech falls back to on-device `expo-speech`, so the child always hears the prompt.
- **Stopping.** `GlobalAudioRouteWatcher` in `app/_layout.tsx` stops all audio on every route change and when the app goes to the background. Screens also stop audio in their own `useFocusEffect` cleanups.
- **Rhymes.** Rhymes play recorded songs (`Rhyme.audio_url`) through `rhymeAudioService`; there is no TTS for songs.

### 5.4 Assets & offline resilience

```mermaid
flowchart LR
    subgraph Bundle["App bundle (always offline)"]
        B1["assets/images/**/*.webp via require()"]
        B2["src/data/* lessons, games, stories, rhymes"]
        B3["Art3D / Glyph SVG art"]
    end
    subgraph Server["Django backend"]
        M1["/media/characters/key.webp (3D renders)"]
        M2["/media/content_pack_v2.zip"]
        A1["/api/* content endpoints"]
    end
    M2 -- "contentPackService: download + unzip once" --> P["Document storage pack"]
    P -- "resolveOfflineMediaSource()" --> R["Remote3DImage / expo-image"]
    M1 -- "characterAsset(key) + ?v=version" --> R
    R -- "cachePolicy memory-disk" --> D["expo-image disk cache"]
    PF["assetPrefetchService (when no pack)"] --> D
    A1 -- "apiService (server wins when online)" --> UI["Screens"]
    B2 -- "fallback when offline or API fails" --> UI
    B1 --> UI
    B3 --> UI
```

- **Bundled art.** Small art is bundled as `.webp` (`imageHelper.ts`). `tests/remoteAssets.test.ts` checks that every bundled `require()` target exists on disk.
- **Remote 3D renders.** About 190 large renders aren't bundled; they come from `/media/characters/`. URLs include a version (`CHARACTER_ASSET_VERSION`), so a re-render busts the cache.
  - Django serves media with `Cache-Control: public, max-age=…` (`DJANGO_MEDIA_CACHE_MAX_AGE`, 30 days by default) and CORS `*`.
- **Offline pack.** On native first launch, `/setup` installs the content pack. Afterwards, `resolveOfflineMediaSource()` rewrites any `/media/…` URL to the local copy.
- **Content.** Server data is merged onto bundled data. Backend rows that are incomplete are ignored, never used as-is (covered by `typeSafetyAndMappers.test.ts`).

---

## 6. Design system, engineering & quality rules

These rules are enforced by review and audit scripts, and many by tests. Keep to them when adding screens.

### Typography, contrast & touch targets

| Rule | How to follow it |
|---|---|
| Button text is **never bold** | Every tappable label (buttons, chips, pills, tabs, toggles, keypad keys, answer cards, bottom nav) uses `fontWeight: '500'`. Headings, card titles, big lesson symbols and reading text may be bold. `ClayButton` already uses 500 |
| Contrast **≥ 4.5:1 (WCAG AA)** | Use `kidTones.<tone>.onFill` for text on a tone's fill. White text fails on sky, sun and mint fills, so those tones use dark `onFill` colours. Check new colour pairs before merging |
| Tap targets **≥ 52px** | Use `ClayButton` sizes (52/56/60). For smaller visuals, add `hitSlop` so the touch area reaches 52px, keep at least about 12px between neighbours, and never add a second `hitSlop` prop to the same element |
| No raw emoji or arrow characters as UI icons | Use `<Glyph name="…" />` from `src/components/fun/KidIcons.tsx` (next, back, close, play, pause, star, lock …) or `Art3D` / `EmojiArt` art |
| Body text colour | Ink `#1E293B` |
| Shadows | Warm clay shadows (`#784820`) through `clayShadow()`, not black |
| Text on 360px phones and tablets | Let titles wrap (`numberOfLines={2}`) rather than truncate; `adjustsFontSizeToFit` doesn't work on web |
| Images | Use `expo-image` (`Image` with `contentFit`) or `Remote3DImage`, never React Native's `Image` |

### TypeScript & lint

- `tsconfig.json` sets `strict: true`. `npx tsc --noEmit` must pass with 0 errors.
- **Conventions:** no `any` / `as any`, and no `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck`. Both counts are currently 0.
  - ESLint doesn't enforce these, so reviewers must.
- `eslint.config.js` enforces `react-hooks/rules-of-hooks` (error) and `react-hooks/exhaustive-deps` (warning). It ignores `backend/` and `scripts/`.
- **No nested buttons:** `tests/validateNoNestedButtons.test.ts` fails if a button contains another button.
- **No vertical `ScrollView` inside another vertical one.** Horizontal rows inside vertical scrolls are fine; use `HorizontalScrollRow`.
- **Use `useWindowDimensions`, not `Dimensions.get`:** `responsiveLayoutAudit.test.ts` enforces this.
- **Generated files** (`animalRenders.ts`, `extraRenders.ts`, `rhymeRenders.ts`) come from the `scripts/` generators; don't edit them by hand.

### Automated test guardrails (`tests/`)

Jest runs 65 suites from `tests/*.test.ts`. Mocks live in `tests/mocks/`; `jest.config.js` maps `expo-image` and other native modules to them. The key guardrails:

| Suite | Protects |
|---|---|
| `offlineProfileOutbox`, `userProgressIsolation` | Offline profile edits survive refreshes; children never share progress keys |
| `functionalAuditFixes`, `cloudSyncAndAudioFeedback` | Atomic coin updates, per-device coin counters, counter-mode merge, shop-unlock sync, payload shape |
| `certificateMilestones` | Certificate milestones and their persistence |
| `qaReleaseFixes` | Guest sign-up keeps every coin, the child's (not the parent's) name, the guest game gate on every game screen, certificate progress at 0/5 |
| `popupsAndGates`, `parentGatePersistence`, `guestModeLimitations` | Parent-gate difficulty and lockout across restarts; the guest game limit |
| `privacyAndAudioHardening`, `audioService` | Names masked before remote TTS; audio interruption and completion |
| `productionCompliance` | Licensed-song removal, playback errors, media URL build gate |
| `typeSafetyAndMappers` | Backend rows validated and merged onto bundled content, never used raw |
| `remoteAssets`, `imageHelper` | Every bundled `require()` exists; remote render URLs are versioned |
| `validateNoNestedButtons`, `responsiveLayoutAudit`, `funKingdomDesign` | Accessibility structure, responsive layout, palette tokens |
| `tracingEngine`, `handwritingAccuracy`, `englishHandwritingAccuracy`, `hindiHandwritingAccuracy`, `shapeTracingAccuracy` | Handwriting and shape tracing accuracy |
| `fullContentAudit`, `lessonCountAccuracy`, `gameContentAccuracy`, `storiesAndQuestionsAudit` | Content correctness across the three languages |

The backend tests live in each app's `tests.py`, plus `accounts/test_endpoint_security.py`, `accounts/test_deep_bug_fixes.py` and `progress/test_integrity.py` (forged lessons, stars and certificates, sign-up coins, late devices, upgrading apps). They cover the endpoint classification audit, child deletion without orphan rows, per-device coin ledgers, the coin cap, shop-unlock sync, rate limits and IDOR checks.

---

## 7. Quick start, commands & deployment

### Frontend

```bash
npm install
cp .env.example .env          # set EXPO_PUBLIC_API_URL (e.g. http://<your-LAN-IP>:8000/api for a phone)
npm start                     # expo start (scan the QR code with Expo Go / a dev build)
npx expo start --web          # or: npm run web
npm run android               # expo run:android (native build)
```

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows  (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env           # DJANGO_SECRET_KEY, DJANGO_DEBUG=True for local dev
python manage.py migrate
python manage.py import_all_data            # load bundled lessons, questions, stories, rhymes …
python manage.py runserver 0.0.0.0:8000
```

`import_all_data` reads `backend/data_exports/kidszone_data.json`. After changing content in `src/data/`, refresh it with **`npm run export:data`** (or `python manage.py import_all_data --refresh-export`) and re-import. **Production must run `import_all_data` too**, or the server keeps serving old questions.

### Verification (run all before committing)

```bash
npx tsc --noEmit                                   # 0 errors
npm run lint                                       # eslint . : 0 problems
npm test                                           # Jest: all suites pass
backend\venv\Scripts\python.exe backend\manage.py test            # Django: all tests pass
backend\venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run
DJANGO_DEBUG=False DJANGO_SECRET_KEY=<key> DJANGO_ALLOWED_HOSTS=<host> \
  backend/venv/Scripts/python.exe backend/manage.py check --deploy  # production settings check
```

### Deployment files

| File | Purpose |
|---|---|
| `app.json` | Expo app config: name, icons, splash, Android/iOS ids, plugins, typed routes, EAS project id |
| `eas.json` | EAS Build profiles: `development` (dev client, internal), `preview` (Android **APK**, internal), `production` (Android **App Bundle**) |
| `plugins/withSmallAndroidApk.js` | Config plugin that keeps the Android APK small |
| `.env.example` | App: `EXPO_PUBLIC_API_URL`, optional `EXPO_PUBLIC_MEDIA_URL` (CDN for 3D renders) |
| `backend/.env.example` | API: `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL`, `DJANGO_SECURE_SSL_REDIRECT`, `DJANGO_HSTS_SECONDS`, `CORS_ALLOWED_ORIGINS` |
| `backend/DEPLOYMENT.md` | Production runbook: PostgreSQL, environment, migrations, content import, Gunicorn systemd unit, Nginx reverse proxy, backups |

Other optional backend settings:

- `DJANGO_SERVE_MEDIA` and `DJANGO_MEDIA_CACHE_MAX_AGE` control how `/media/` is served and cached.
- `DJANGO_THROTTLE_*` overrides the rate limits.

> Note: the root `.env.example` also lists `CORS_ALLOW_ALL_ORIGINS`, but `settings.py` no longer reads it. CORS comes from `DJANGO_CORS_ALLOWED_ORIGINS` / `CORS_ALLOWED_ORIGINS`, and allows all origins only when `DEBUG` is on.

**Release checklist:**
1. Run the verification commands above.
2. On the server, run `python manage.py migrate`. The `gamification` migrations `0003` (per-device coin counters, earning bucket) and `0004` (shop unlocks) must be applied before the new app version syncs.
3. Run `python manage.py import_all_data` if content changed.
4. Build with `eas build --profile preview` (APK) or `--profile production` (AAB).

### Related documents

- [`docs/CONTENT_MANAGEMENT_GUIDE.md`](CONTENT_MANAGEMENT_GUIDE.md): adding and editing lessons, games and stories.
- [`backend/README_CONTENT_IMPORT.md`](../backend/README_CONTENT_IMPORT.md): content import details.
- [`backend/DEPLOYMENT.md`](../backend/DEPLOYMENT.md): production operations.
