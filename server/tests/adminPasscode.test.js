import { isValidAdminPasscode } from '../utils/adminPasscode.js';

describe('isValidAdminPasscode', () => {
  const original = process.env.ADMIN_SECRET_KEY;
  afterEach(() => {
    if (original === undefined) delete process.env.ADMIN_SECRET_KEY;
    else process.env.ADMIN_SECRET_KEY = original;
  });

  it('rejects everything when ADMIN_SECRET_KEY is not set', () => {
    delete process.env.ADMIN_SECRET_KEY;
    expect(isValidAdminPasscode('eduquest_admin_777')).toBe(false);
    expect(isValidAdminPasscode('')).toBe(false);
  });

  it('accepts only the configured secret', () => {
    process.env.ADMIN_SECRET_KEY = 'a-long-test-secret';
    expect(isValidAdminPasscode('a-long-test-secret')).toBe(true);
    expect(isValidAdminPasscode('a-long-test-secreT')).toBe(false);
    expect(isValidAdminPasscode('short')).toBe(false);
    expect(isValidAdminPasscode(undefined)).toBe(false);
    expect(isValidAdminPasscode({})).toBe(false);
  });
});
