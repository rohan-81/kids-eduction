<img src="assets/icon.png" width="80" alt="Clevo Kids app icon">

# Clevo Kids

Clevo Kids helps children aged 2–8 learn in **Gujarati, Hindi and English**. Children can trace letters, practise maths, play games and listen to narrated stories. Parents can manage profiles and follow learning progress across web, Android and iOS.

[Try the website](https://clevokids.techphinlabs.com) · [Download ZIP](https://github.com/rohan-81/kids-eduction/archive/refs/heads/main.zip) · [Local setup](#run-the-app-locally) · [Troubleshooting](#troubleshooting)

## Run the app locally

**Start with the web version.** You need two terminals. Django runs the API and saves your data in SQLite. Expo displays the app in your browser. You can play as a guest without creating an account.

### 1. Install the tools

| Tool | Recommended version | Check in a new terminal |
| --- | --- | --- |
| [Node.js with npm](https://nodejs.org/en/download) | Node.js 22 LTS, 22.13 or later in that series | `node -v` and `npm -v` |
| [Python with pip](https://www.python.org/downloads/) | Python 3.11 | Windows `py -3.11 --version` or macOS/Linux `python3.11 --version` |
| [VS Code](https://code.visualstudio.com/) (optional) | Any recent version | Use **File → Open Folder** |

You need internet access to install dependencies. Git, Android Studio, PostgreSQL and a cloud account are optional for the local web setup.

### 2. Extract the ZIP and find the project root

1. Choose **Code → Download ZIP** on GitHub and extract the archive.
2. Open the extracted folder. If it contains another folder with a similar name, open that folder too.
3. Find **`package.json`, `app.json`, `app/` and `backend/` together**. This folder is the **project root**. Open it in VS Code and select **Terminal → New Terminal**.

```text
kids-eduction-main/       ← project root for npm commands
├── package.json
├── package-lock.json
├── app.json
├── app/
├── src/
└── backend/              ← run Django commands here
    ├── manage.py
    └── requirements.txt
```

Your folder name may differ. If using a separate terminal, enter your extracted folder first. For example, on Windows use `cd "C:\Projects\kids-eduction-main"`.

### 3. Install the frontend libraries

**Terminal 1 · project root**

```sh
npm ci
```

This installs Expo, React Native, TypeScript and the other libraries listed in [package.json](package.json), using the versions in [package-lock.json](package-lock.json). It also copies the web speech runtime. Keep the included `.npmrc` file. No global Expo installation is needed.

> **Keep your test data local.** The root `.env.example` points to the live API. Leave the root without a `.env` file for this guide. Create only the backend file described below.

### 4. Create the local settings file

In your editor, create **`backend/.env`** next to `manage.py`. Check that the filename is exactly `.env` with no `.txt` extension. Paste these three lines and save.

```dotenv
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost,10.0.2.2
DJANGO_EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
```

Use these settings only on your development computer. Leaving `DATABASE_URL` unset selects `backend/db.sqlite3`. Debug mode lets Django use a local development key. Messages sent through Django's console email backend appear in Terminal 1. Keep real credentials and production data out of this setup.

### 5. Install Python libraries and start the backend

**Terminal 1 · start at the project root**. Choose one block for your operating system. The `.venv` folder keeps this project's Python libraries separate from other projects.

**Windows PowerShell**

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py import_all_data
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

**macOS or Linux**

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py import_all_data
python manage.py runserver 127.0.0.1:8000
```

[requirements.txt](backend/requirements.txt) installs Django, Django REST Framework, Pillow and the other Python dependencies. `migrate` creates the database tables. `import_all_data` loads lessons, questions and other educational content from the included data export.

**Check your progress** before opening the app.

- Open [the local health check](http://127.0.0.1:8000/api/health/). Expect `{"status": "ok", "db": "ok"}`.
- Open [lesson categories](http://127.0.0.1:8000/api/lessons/categories/). You should see category data.
- Leave Terminal 1 running.

### 6. Open the app

**Terminal 2 · project root**. In VS Code, click **+** in the terminal panel. Check that the current folder contains `package.json`.

```sh
npm run web -- --localhost
```

Open the address Expo prints, usually [http://localhost:8081](http://localhost:8081). On the sign-in screen, choose **Play as Guest for Now**. Select a language, open a lesson and try the speaker button.

### Start again tomorrow

Press **Ctrl+C** in each terminal to stop. Keep `node_modules/`, `backend/.venv/` and `backend/db.sqlite3`. Next time, open two terminals at the project root and run the commands below.

| Terminal | Windows PowerShell | macOS or Linux |
| --- | --- | --- |
| 1 · backend | `cd backend` then `.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000` | `cd backend` then `.venv/bin/python manage.py runserver 127.0.0.1:8000` |
| 2 · frontend | `npm run web -- --localhost` | `npm run web -- --localhost` |

Repeat `npm ci` when the lockfile changes. Reinstall Python requirements when `requirements.txt` changes. Run `migrate` after receiving new database migrations.

## Find your way around the code

| I want to change… | Start here |
| --- | --- |
| Screens and navigation | [app/](app/) |
| Reusable UI and colours | [src/components/](src/components/) and [src/theme/](src/theme/) |
| Lessons and activities | [src/data/](src/data/) |
| Narration and voices | [audioService.ts](src/services/audioService.ts) and [public/speech/](public/speech/) |
| How the app connects to Django | [apiConfig.ts](src/services/apiConfig.ts) |
| API routes and database configuration | [urls.py](backend/config/urls.py) and [settings.py](backend/config/settings.py) |
| Automated checks | [tests/](tests/) and [GitHub Actions](.github/workflows/ci.yml) |
| Mobile builds | [eas.json](eas.json), [app.config.js](app.config.js) and [plugins/](plugins/) |

After editing the TypeScript curriculum, run `npm run export:data` from the root. Then repeat the `import_all_data` command from step 5 inside `backend/` to refresh the local database.

## Test your changes

Run these checks from the **project root**. The Android prebuild generates launcher icons that the test suite checks. Use a fresh checkout or back up custom native edits first because prebuild can update native files.

```sh
npx tsc --noEmit
npm run lint
npx expo prebuild --platform android --no-install
npm test -- --runInBand
```

For Django tests, open **`backend/`**. Activate your environment with `.\.venv\Scripts\Activate.ps1` on Windows PowerShell or `source .venv/bin/activate` on macOS/Linux. If PowerShell blocks activation, replace `python` below with `.\.venv\Scripts\python.exe`.

```sh
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

## Optional mobile setup

- **Android emulator** — Install Android Studio, the Android SDK and a compatible JDK. Start a virtual device, keep Django running and run `npm run android` from the root. If auto-detection selects the wrong host, set `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api` in the root `.env` and restart Expo.
- **iOS simulator** — On macOS with Xcode installed, run `npm run ios` from the root.
- **Physical phone** — On a trusted private network, add your computer's LAN IP to `DJANGO_ALLOWED_HOSTS` in `backend/.env`. Replace `127.0.0.1` in the Django start command with that IP. Set `EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_IP:8000/api` in the root `.env` using the same IP. Restart Expo without `--localhost` using `npm start`. On the phone, `localhost` means the phone itself. Keep the debug server off the public internet.

### Android builds

For preview and production builds, configure `EXPO_PUBLIC_API_URL` (HTTPS ending in `/api`), `EXPO_PUBLIC_MEDIA_URL` (HTTPS ending in `/media`) and `EXPO_PUBLIC_SUPPORT_EMAIL` in the build environment. Users can read these values. Never put private keys or passwords in `EXPO_PUBLIC_*` variables.

| Goal | Command from the root |
| --- | --- |
| Local ARM64 test APK on Windows | `npm run apk:fast` |
| EAS test APK for ARM64 phones | `eas build --platform android --profile preview-fast` |
| EAS test APK for 32-bit and 64-bit ARM phones | `eas build --platform android --profile preview` |
| Android App Bundle for store submission | `eas build --platform android --profile production` |

The Windows shortcut needs the generated `android/` folder and writes `android/app/build/outputs/apk/release/app-release.apk`. Use it for testing. Both fast options skip code and resource shrinking. EAS commands require the EAS CLI, an Expo account and access to the configured project.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| npm cannot find `package.json` | You may be in the outer ZIP folder or inside `backend/`. Open the folder containing both `package.json` and `app.json`. |
| PowerShell blocks `npm.ps1` | Use `npm.cmd ci` and `npm.cmd run web -- --localhost`, or use Command Prompt. |
| Python cannot find Django | Use the Python executable inside `backend/.venv/` and install `requirements.txt` with that same executable. |
| `DJANGO_SECRET_KEY` error | Check that `backend/.env` is beside `manage.py` and contains `DJANGO_DEBUG=True` for local development. Restart Django. |
| Empty lessons or missing tables | Repeat `migrate` and `import_all_data` from step 5. Check the lesson categories URL again. |
| Port 8000 is busy | Check which service owns it. Local web development expects port 8000. Use an isolated environment if a live service already uses that port. |
| Expo shows old content | Stop Expo and run `npx expo start --web --localhost --clear` from the project root. |
| Gujarati or Hindi sounds different locally | The ZIP omits the hosted neural model weights. The browser can use a matching device voice or eSpeak NG. If installation scripts were skipped, run `npm run postinstall` at the root. |

## License and audio credits

The application code is licensed under MIT. Third-party assets and speech components have separate terms. See [audio provenance](AUDIO_PROVENANCE.md).

The [Hindi](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-hindi) and [Gujarati](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-gujarati) models by Sulabh Katiyar are credited under CC BY 4.0. They use the [Vocos 24 kHz vocoder](https://huggingface.co/charactr/vocos-mel-24khz). The bundled eSpeak NG runtime includes its [GPL license](public/speech/vendor/COPYING) and [build instructions](public/speech/vendor/README.md).
