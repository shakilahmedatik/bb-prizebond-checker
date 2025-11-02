import { fetch } from 'undici';

interface HeadCondition {
  etag?: string | null;
  lastModified?: string | null;
}

export interface HeadResponse {
  status: number;
  headers: Record<string, string>;
}

/** HTTP GET returning Buffer with UA + timeout via AbortController */
export async function httpGet(
  url: string,
  ua: string,
  timeoutMs: number
): Promise<Buffer> {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': ua, 'Accept': '*/*' },
      redirect: 'follow',
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } finally {
    clearTimeout(timeout);
  }
}

/** HTTP HEAD returning status + headers */
export async function httpHead(
  url: string,
  ua: string,
  timeoutMs: number,
  condition?: HeadCondition
): Promise<HeadResponse> {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      'User-Agent': ua,
      Accept: '*/*'
    };
    if (condition?.etag) headers['If-None-Match'] = condition.etag;
    if (condition?.lastModified) headers['If-Modified-Since'] = condition.lastModified;

    const res = await fetch(url, {
      method: 'HEAD',
      headers,
      redirect: 'follow',
      signal: ctrl.signal
    });
    const headerMap: Record<string, string> = {};
    for (const [key, value] of res.headers) {
      headerMap[key.toLowerCase()] = value;
    }
    return { status: res.status, headers: headerMap };
  } finally {
    clearTimeout(timeout);
  }
}

/** Normalize to 7-digit number string */
export function normalizeBond(numStr: string): string {
  const digits = (numStr ?? '').replace(/\D+/g, '');
  return digits.padStart(7, '0').slice(-7);
}

/** Expand input like "0012345~0012350, 0030401, 1234708" to array of 7-digit strings */
export function expandInput(input: string): string[] {
  const out = new Set<string>();
  const parts = input
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  for (const p of parts) {
    const m = p.match(/^(\d+)\s*~\s*(\d+)$/);
    if (m) {
      let a = Number(m[1]),
        b = Number(m[2]);
      if (Number.isNaN(a) || Number.isNaN(b)) continue;
      if (a > b) [a, b] = [b, a];
      for (let x = a; x <= b; x++) out.add(normalizeBond(String(x)));
    } else {
      out.add(normalizeBond(p));
    }
  }
  return [...out];
}
