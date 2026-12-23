import dns from 'dns/promises';
import net from 'net';
import { AppError } from './AppError';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.google',
  'instance-data',
]);

function ipToLong(ip: string): number | null {
  if (!net.isIPv4(ip)) return null;
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv6(ip)) {
    const normalized = new URL(`http://[${ip.split('%')[0]}]`).hostname.slice(1, -1);
    // Require global unicast space and exclude special-purpose prefixes.
    return !/^[23][0-9a-f]{3}:/.test(normalized)
      || /^(2001:(?:[0-9a-f]{0,2}|1[0-9a-f]{2}|db8):|2002:|3fff:)/.test(normalized);
  }

  const n = ipToLong(ip);
  if (n === null) return true;

  const ranges: Array<[number, number]> = [
    [ipToLong('0.0.0.0')!, ipToLong('0.255.255.255')!],
    [ipToLong('10.0.0.0')!, ipToLong('10.255.255.255')!],
    [ipToLong('100.64.0.0')!, ipToLong('100.127.255.255')!],
    [ipToLong('127.0.0.0')!, ipToLong('127.255.255.255')!],
    [ipToLong('168.63.129.16')!, ipToLong('168.63.129.16')!],
    [ipToLong('169.254.0.0')!, ipToLong('169.254.255.255')!],
    [ipToLong('172.16.0.0')!, ipToLong('172.31.255.255')!],
    [ipToLong('192.0.0.0')!, ipToLong('192.0.0.255')!],
    [ipToLong('192.0.2.0')!, ipToLong('192.0.2.255')!],
    [ipToLong('192.88.99.0')!, ipToLong('192.88.99.255')!],
    [ipToLong('198.51.100.0')!, ipToLong('198.51.100.255')!],
    [ipToLong('203.0.113.0')!, ipToLong('203.0.113.255')!],
    [ipToLong('192.168.0.0')!, ipToLong('192.168.255.255')!],
    [ipToLong('198.18.0.0')!, ipToLong('198.19.255.255')!],
    [ipToLong('224.0.0.0')!, ipToLong('255.255.255.255')!],
  ];

  return ranges.some(([start, end]) => n >= start && n <= end);
}

export function assertSafeUrlShape(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError('Invalid URL format', 400);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new AppError('Only http and https URLs are allowed', 400);
  }

  if (parsed.username || parsed.password) {
    throw new AppError('URLs with credentials are not allowed', 400);
  }

  const hostname = monitorHostname(parsed).toLowerCase().replace(/\.$/, '');

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new AppError('URL targets a blocked hostname', 400);
  }

  if (hostname === 'metadata.google.internal' || hostname.includes('169.254.169.254')) {
    throw new AppError('Cloud metadata endpoints are not allowed', 400);
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new AppError('Private or reserved IP addresses are not allowed', 400);
  }

  return parsed;
}

export function monitorHostname(url: URL): string {
  return url.hostname.replace(/^\[|\]$/g, '');
}

export async function assertSafeMonitorUrl(rawUrl: string): Promise<URL> {
  const parsed = assertSafeUrlShape(rawUrl);
  const hostname = monitorHostname(parsed);

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError('Private or reserved IP addresses are not allowed', 400);
    }
    return parsed;
  }

  let addresses: string[];
  try {
    const result = await dns.lookup(hostname, { all: true, verbatim: true });
    addresses = result.map((r) => r.address);
  } catch {
    throw new AppError('Unable to resolve hostname for monitoring URL', 400);
  }

  if (addresses.length === 0) {
    throw new AppError('Unable to resolve hostname for monitoring URL', 400);
  }

  for (const address of addresses) {
    if (isPrivateOrReservedIp(address)) {
      throw new AppError('URL resolves to a private or reserved IP address', 400);
    }
  }

  return parsed;
}
