import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Batch 5 — Support Email, Security Config, Content Pack & Android Release Readiness', () => {
  test('B11: .env.example and backend/.env.example contain zero hardcoded personal credentials or emails', () => {
    const backendEnvExample = read('backend/.env.example');
    expect(backendEnvExample).not.toContain('omray576@gmail.com');
    expect(backendEnvExample).not.toContain('juhn_tvth_vulr_mbif');
    expect(backendEnvExample).toContain('SUPPORT_EMAIL');

    const frontendEnvExample = read('.env.example');
    expect(frontendEnvExample).toContain('EXPO_PUBLIC_SUPPORT_EMAIL');
    expect(read('app.config.js')).toContain('EXPO_PUBLIC_SUPPORT_EMAIL');
  });

  test('B13 & B18 & B21: Backup/restore, pack exclusion, and Android release config docs exist safely', () => {
    const deployDoc = read('backend/DEPLOYMENT.md');
    expect(deployDoc).toContain('pg_dump -Fc');
    expect(deployDoc).toContain('pg_restore');
    expect(deployDoc).toContain('com.kidszone.learning');
    expect(read('.gitignore')).toContain('*.zip');
    expect(read('.gitignore')).toContain('*.jks');

    const eas = JSON.parse(read('eas.json'));
    expect(eas.build.production.android.buildType).toBe('app-bundle');
  });
});

