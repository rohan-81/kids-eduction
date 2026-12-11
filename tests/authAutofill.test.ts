import * as fs from 'fs';
import * as path from 'path';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

/** Each TextInput bound to `value={field}` must carry the expected autofill hint. */
const hintFor = (src: string, field: string) => {
  const m = src.match(new RegExp(`value=\\{${field}\\}\\s*\\n\\s*autoComplete="([a-z-]+)"`));
  return m ? m[1] : null;
};

describe('Sign-in and sign-up forms work with browser autofill and password managers', () => {
  test('login fields declare username and current-password', () => {
    const src = read('app/login.tsx');
    expect(hintFor(src, 'username')).toBe('username');
    expect(hintFor(src, 'password')).toBe('current-password');
  });

  test('register fields declare name, username, email, new-password and one-time-code', () => {
    const src = read('app/register.tsx');
    expect(hintFor(src, 'parentName')).toBe('name');
    expect(hintFor(src, 'username')).toBe('username');
    expect(hintFor(src, 'email')).toBe('email');
    expect(src).toMatch(/value=\{email\}\s+autoComplete="email"\s+textContentType="emailAddress"\s+editable=\{!isLoading && !otpStep\}/);
    expect(src).toMatch(/setEmail\(cleanEmail\);\s+setOtpStep\(true\);/);
    expect(hintFor(src, 'password')).toBe('new-password');
    expect(hintFor(src, 'confirmPassword')).toBe('new-password');
    expect(hintFor(src, 'otpCode')).toBe('one-time-code');
    expect(hintFor(src, 'childNickname')).toBe('off');
  });

  test('password fields sit inside a web <form> that never submits natively', () => {
    for (const file of ['app/login.tsx', 'app/register.tsx']) {
      const src = read(file);
      const open = src.indexOf('<WebForm');
      const close = src.indexOf('</WebForm>');
      expect(open).toBeGreaterThan(-1);
      const inside = src.slice(open, close);
      expect(inside).toContain('secureTextEntry');
    }
    const form = read('src/components/common/WebForm.tsx');
    expect(form).toContain("display: 'contents'");
    expect(form).toContain('event.preventDefault()');
    expect(form).toContain("if (Platform.OS !== 'web') return <>{children}</>;");
  });
});
