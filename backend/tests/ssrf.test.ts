import { assertSafeUrlShape } from '../src/utils/ssrf';

describe('SSRF protection', () => {
  it('allows public https URLs', () => {
    const url = assertSafeUrlShape('https://example.com/health');
    expect(url.hostname).toBe('example.com');
  });

  it('rejects localhost', () => {
    expect(() => assertSafeUrlShape('http://localhost/admin')).toThrow(/blocked/i);
  });

  it('rejects private IPv4', () => {
    expect(() => assertSafeUrlShape('http://192.168.1.10/')).toThrow(/private|reserved/i);
    expect(() => assertSafeUrlShape('http://10.0.0.5/')).toThrow(/private|reserved/i);
    expect(() => assertSafeUrlShape('http://127.0.0.1/')).toThrow(/private|reserved/i);
  });

  it('rejects reserved IPv6 destinations while allowing global addresses', () => {
    expect(() => assertSafeUrlShape('http://[::1]/')).toThrow(/private|reserved/i);
    expect(() => assertSafeUrlShape('http://[fe80::1]/')).toThrow(/private|reserved/i);
    expect(assertSafeUrlShape('https://[2606:4700::1111]/').protocol).toBe('https:');
  });

  it('rejects cloud metadata IP', () => {
    expect(() => assertSafeUrlShape('http://169.254.169.254/latest/meta-data')).toThrow();
  });

  it('rejects non-http protocols', () => {
    expect(() => assertSafeUrlShape('ftp://example.com/file')).toThrow(/http/i);
  });

  it('rejects URLs with embedded credentials', () => {
    expect(() => assertSafeUrlShape('https://user:pass@example.com')).toThrow(/credentials/i);
  });
});
