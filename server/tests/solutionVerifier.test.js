import { jest } from '@jest/globals';
import { parseTestVerdict, verifyPistonSolution } from '../services/solutionVerifier.js';

describe('parseTestVerdict', () => {
  const marker = '__EQ_TEST_END_abc__';

  it('reads the verdict printed before the end marker', () => {
    const out = `hello\n{"success": true, "message": "ok"}\n${marker}\n`;
    expect(parseTestVerdict(out, marker)).toEqual({ success: true, message: 'ok' });
  });

  it('returns null when the program exits before the marker', () => {
    expect(parseTestVerdict('{"success": true}\n', marker)).toBeNull();
  });

  it('uses the last verdict line (the real test runs after student code)', () => {
    const out = `{"success": true}\n{"success": false, "message": "wrong"}\n${marker}`;
    expect(parseTestVerdict(out, marker)).toEqual({ success: false, message: 'wrong' });
  });

  it('works without a marker (C/C++ tests own main)', () => {
    expect(parseTestVerdict('{"success": true, "message": "Correct!"}')).toEqual({
      success: true,
      message: 'Correct!',
    });
  });

  it('returns null for malformed output', () => {
    expect(parseTestVerdict('{"success": tru', null)).toBeNull();
    expect(parseTestVerdict('', null)).toBeNull();
  });
});

describe('verifyPistonSolution', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  // Fake Piston: echoes whatever line the test would print, then the marker
  // the server appended (if any).
  const mockPiston = (verdictLine) => {
    global.fetch = jest.fn(async (_url, init) => {
      const body = JSON.parse(init.body);
      const source = body.files[0].content;
      const marker = (source.match(/__EQ_TEST_END_[0-9a-f]+__/) || [])[0];
      const stdout = [verdictLine, marker].filter(Boolean).join('\n');
      return { ok: true, json: async () => ({ run: { stdout, stderr: '' } }) };
    });
  };

  it('passes when the test prints success', async () => {
    mockPiston('{"success": true, "message": "Great"}');
    const res = await verifyPistonSolution({
      language: 'javascript',
      code: 'const message = "Hello World";',
      testFunction: 'console.log(JSON.stringify({ success: true }))',
    });
    expect(res).toEqual({ supported: true, passed: true, message: 'Great' });

    const sent = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(sent.language).toBe('javascript');
    expect(sent.files[0].name).toBe('main.js');
    expect(sent.files[0].content).toContain('const message = "Hello World";');
  });

  it('fails when the test prints failure', async () => {
    mockPiston('{"success": false, "message": "nope"}');
    const res = await verifyPistonSolution({ language: 'python3', code: 'x = 1', testFunction: 'print(1)' });
    expect(res.passed).toBe(false);
    const sent = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(sent.language).toBe('python');
    expect(sent.files[0].name).toBe('main.py');
  });

  it('reports unsupported languages without calling Piston', async () => {
    global.fetch = jest.fn();
    const res = await verifyPistonSolution({ language: 'brainfuck', code: '+', testFunction: '' });
    expect(res).toEqual({ supported: false, passed: false });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('throws when the code runner is down', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 502 }));
    await expect(
      verifyPistonSolution({ language: 'javascript', code: '1', testFunction: '' }),
    ).rejects.toThrow('502');
  });
});
