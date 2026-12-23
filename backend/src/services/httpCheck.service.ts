import dns from 'dns';
import http from 'http';
import https from 'https';
import type { LookupFunction } from 'net';
import { env } from '../config/env';
import { assertSafeUrlShape, isPrivateOrReservedIp, monitorHostname } from '../utils/ssrf';

export interface HttpCheckOutcome {
  isUp: boolean;
  statusCode: number | null;
  responseTimeMs: number | null;
  errorMessage: string | null;
}

const lookupPublicAddress: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, family: options.family }, (error, addresses) => {
    if (error) return callback(error, '', 0);
    if (addresses.length === 0 || addresses.some(({ address }) => isPrivateOrReservedIp(address))) {
      return callback(new Error('Hostname has no safe public address'), '', 0);
    }
    if (options.all) return callback(null, addresses);
    const { address, family } = addresses[0];
    callback(null, address, family);
  });
};

function requestHeaders(url: URL, method: string, signal: AbortSignal) {
  const client = url.protocol === 'https:' ? https : http;

  return new Promise<{ statusCode: number; location?: string }>((resolve, reject) => {
    const request = client.request(url, {
      hostname: monitorHostname(url),
      method,
      agent: false,
      lookup: lookupPublicAddress,
      signal,
      headers: { 'User-Agent': 'PulseOps-Monitor/1.0', Accept: '*/*' },
    }, (response) => {
      resolve({ statusCode: response.statusCode ?? 0, location: response.headers.location });
      response.destroy();
    });
    request.once('error', reject);
    request.end();
  });
}

export async function runHttpCheck(input: {
  url: string;
  method: string;
  timeoutMs: number;
  expectedStatusCode: number;
}): Promise<HttpCheckOutcome> {
  const start = Date.now();
  const signal = AbortSignal.timeout(input.timeoutMs);

  try {
    let url = assertSafeUrlShape(input.url);
    for (let redirects = 0; ; redirects++) {
      const { statusCode, location } = await requestHeaders(url, input.method, signal);
      if (location && [301, 302, 303, 307, 308].includes(statusCode) && redirects < env.MAX_REDIRECTS) {
        url = assertSafeUrlShape(new URL(location, url).href);
        continue;
      }

      const isUp = statusCode === input.expectedStatusCode;
      return {
        isUp,
        statusCode,
        responseTimeMs: Date.now() - start,
        errorMessage: isUp ? null : `Expected status ${input.expectedStatusCode}, got ${statusCode}`,
      };
    }
  } catch (error) {
    return {
      isUp: false,
      statusCode: null,
      responseTimeMs: Date.now() - start,
      errorMessage: signal.aborted
        ? `Request timed out after ${input.timeoutMs}ms`
        : error instanceof Error ? error.message : 'Unknown check failure',
    };
  }
}
