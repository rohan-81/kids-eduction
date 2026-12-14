# KidsZone Backend - Production Deployment & Operations Guide

This guide details the steps to deploy the Django backend for the Kids Learning Application in a production environment with PostgreSQL, Gunicorn, Nginx, and automatic static content ingestion.

---

## 1. Prerequisites

- Python 3.10+
- Node.js 18+ (used for running the static data extractor)
- PostgreSQL 14+
- Nginx & Gunicorn
- SSL Certificate (Let's Encrypt / Certbot)

---

## 2. Server Setup & PostgreSQL Initialization

### A. Create PostgreSQL Database and User
```bash
sudo -u postgres psql

-- Inside PostgreSQL prompt:
CREATE DATABASE kidszone_db WITH ENCODING 'UTF8' LC_COLLATE = 'en_US.UTF-8' LC_CTYPE = 'en_US.UTF-8';
CREATE USER kidszone_user WITH PASSWORD 'YourStrongSecurePasswordHere!';
GRANT ALL PRIVILEGES ON DATABASE kidszone_db TO kidszone_user;
ALTER DATABASE kidszone_db OWNER TO kidszone_user;
\q
```

---

## 3. Application Deployment & Environment Setup

### A. Clone Codebase & Create Virtual Environment
```bash
cd /var/www/kids-education
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r backend/requirements.txt
```

### B. Configure Environment Variables
Copy the template and fill in production secrets:
```bash
cp backend/.env.example backend/.env
nano backend/.env
```
Ensure:
- `DJANGO_DEBUG=False`
- `DJANGO_SECRET_KEY` is a unique 50+ character random string
- `DATABASE_URL=postgres://kidszone_user:YourStrongSecurePasswordHere!@localhost:5432/kidszone_db`
- `DJANGO_ALLOWED_HOSTS=api.yourkidsdomain.com`

---

## 4. Database Migrations & Content Ingestion

### A. Apply Database Migrations
```bash
cd backend
python manage.py migrate
```

### B. Single Command Automatic Educational Content Import
Run the centralized, idempotent import tool to discover and populate all 1,280+ educational records:
```bash
# Optional dry run to preview discovery metrics:
python manage.py import_all_data --dry-run

# Live import:
python manage.py import_all_data
```

### C. Create Superuser (Admin Dashboard Access)
```bash
python manage.py createsuperuser
```

### D. Collect Static Files
```bash
python manage.py collectstatic --noinput
```

---

## 5. Systemd Service Configuration (Gunicorn)

Create `/etc/systemd/system/kidszone.service`:
```ini
[Unit]
Description=KidsZone Django Backend Daemon
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/kids-education/backend
ExecStart=/var/www/kids-education/venv/bin/gunicorn \
          --access-logfile /var/log/kidszone_access.log \
          --error-logfile /var/log/kidszone_error.log \
          --workers 3 \
          --bind 127.0.0.1:8000 \
          config.wsgi:application

Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl start kidszone
sudo systemctl enable kidszone
```

---

## 6. Nginx Reverse Proxy Configuration

Create `/etc/nginx/sites-available/kidszone`:
```nginx
server {
    listen 80;
    server_name api.yourkidsdomain.com;

    location /static/ {
        alias /var/www/kids-education/backend/staticfiles/;
    }

    location /media/ {
        alias /var/www/kids-education/backend/media/;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Enable site and obtain SSL:
```bash
sudo ln -s /etc/nginx/sites-available/kidszone /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
sudo certbot --nginx -d api.yourkidsdomain.com
```

---

## 7. PostgreSQL Backup & Restore Strategy

### Backup Frequency, Retention & Access Control
- **Frequency:** Automated encrypted daily logical backups (`02:00 UTC`) plus a manual pre-migration snapshot before running any destructive schema/data migration.
- **Retention:** Retain 7 daily snapshots, 4 weekly snapshots, and 3 monthly snapshots in private, versioned off-site object storage (S3 Glacier / GCS) encrypted at rest with IAM least-privilege access.
- **Child Privacy Rule:** Never commit SQL dumps to Git, never overwrite live production directly during verification, and never copy production parent/child rows into local development databases.
- **Hosted Infrastructure Check:** Owner verification is required on the Neon / Render PostgreSQL dashboard to confirm automated Point-in-Time Recovery (PITR) / snapshot retention matches the policy above.

### Automated Nightly Custom-Format Backup (`pg_dump -Fc`)
```bash
0 2 * * * pg_dump -Fc --no-owner --no-acl -U kidszone_user -h localhost kidszone_db > /var/backups/kidszone_db_$(date +\%F).dump
```

### Safe Verification Restore (Disposable Database Only)
```bash
# Create an isolated scratch database first — NEVER target live production directly:
createdb -U kidszone_user -h localhost kidszone_restore_test
pg_restore -U kidszone_user -h localhost -d kidszone_restore_test --clean --if-exists /var/backups/kidszone_db_YYYY-MM-DD.dump
python manage.py check
dropdb -U kidszone_user -h localhost kidszone_restore_test
```

---

## 8. Hosting Plan & Sleeping Server Behavior (Cold Starts)

- On free-tier Render Web Services, idle instances spin down after ~15 minutes of inactivity and take ~30–60s on cold start.
- The mobile client mitigates transient cold-start timeouts via bounded request timeouts and automatic exponential backoff retries in `src/services/contentPackService.ts` and `src/services/apiService.ts`.
- Client retries **cannot eliminate** server cold starts; upgrading the API service to an always-on non-sleeping Render/VPS plan requires owner infrastructure approval and billing configuration.

---

## 9. Android Release Signing & AAB Build Preparation

- `applicationId`: `com.kidszone.learning` (`android/app/build.gradle`)
- Store release keystores (`.jks`) **outside Git** (already gitignored by `*.jks`) and manage cloud builds via EAS (`eas.json` `production` profile) or CI secrets:
  - Required EAS/build secrets: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_MEDIA_URL` (ending in `/media`), `EXPO_PUBLIC_SUPPORT_EMAIL`, and optional `EXPO_PUBLIC_SENTRY_DSN` / `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
  - Release build command (when keystore / EAS credentials are authorized): `eas build --platform android --profile production` (produces Play-ready signed `.aab`).
  - Before Play upload, increment `versionCode` & `version` in `app.json`, configure Play App Signing, and complete external DPDP / Google Play Families legal & audio provenance sign-off.

## Offline content pack (`content_pack_<version>.zip`)

The 30 MB pack the app downloads on first launch is **not kept in git** (each version would add another
30 MB to the repository for good). It is built from the media files that are in git:

- The server builds it by itself the first time a phone asks for `/media/content_pack_<version>.zip`
  (a few seconds; Render starts each deploy with an empty disk). The supported versions are listed in
  `backend/config/content_pack.py`. The v1 URL remains available for previously distributed APKs.
- To prepare both packs before the first phone asks, add this as the last step of the Render build command:
  `python scripts/build_content_pack.py`
- When pack files are replaced under the same names, bump `PACK_VERSION` there and `CONTENT_PACK_VERSION`
  in `src/services/contentPackService.ts` together.

## Daily Games leaderboard and awards

Apply the migrations before deploying the Daily Games API. Configure the backend's scheduled task
to run python manage.py roll_daily_leagues from the backend directory daily at 18:35 UTC
(35 18 * * *), which is 00:05 IST. The command closes the previous day's winners and creates
the current weekly league memberships. Re-running it preserves existing trophies, promotions
and coin credits.

Daily reminders use native local notifications. Verify permission, the 08:00 local reminder
and its tap-to-open behavior on a fresh native build before release.
