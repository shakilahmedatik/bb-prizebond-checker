import cron from 'node-cron';
import { getLast8Draws } from './scrape.js'; // returns ScrapeResult now
import { harvestDraw } from './harvest.js';
import { PrizeBondStore, rebuildIndex } from './store.js';
import { CONFIG } from './config.js';
import { saveCache } from './cache.js';
import { httpHead } from './utils.js';
import type pino from 'pino';
import type { ScrapeResult } from './types.js';

interface PageMetadata {
  etag?: string;
  lastModified?: string;
  contentLength?: string;
  signature: string | null;
}

let lastPageMetadata: PageMetadata | null = null;

function computeSignature(headers: Record<string, string>): string | null {
  const parts = [
    headers['etag'],
    headers['last-modified'],
    headers['content-length']
  ].filter((p): p is string => Boolean(p));
  return parts.length ? parts.join('|') : null;
}

function buildMetadata(headers: Record<string, string>): PageMetadata {
  return {
    etag: headers['etag'],
    lastModified: headers['last-modified'],
    contentLength: headers['content-length'],
    signature: computeSignature(headers)
  };
}

function applyMetadata(metadata: PageMetadata | null | undefined): void {
  if (!metadata) return;
  lastPageMetadata = {
    etag: metadata.etag,
    lastModified: metadata.lastModified,
    contentLength: metadata.contentLength,
    signature: metadata.signature ?? null
  };
}

async function ensureMetadata(
  log: pino.Logger,
  metadata?: PageMetadata | null
): Promise<void> {
  if (metadata) {
    applyMetadata(metadata);
    return;
  }

  try {
    const head = await httpHead(
      CONFIG.baseUrl,
      CONFIG.userAgent,
      CONFIG.requestTimeoutMs
    );
    applyMetadata(buildMetadata(head.headers));
  } catch (err) {
    log.warn({ err }, 'Failed to refresh page metadata after update.');
  }
}

async function performLightweightCheck(log: pino.Logger): Promise<void> {
  try {
    const condition =
      lastPageMetadata && (lastPageMetadata.etag || lastPageMetadata.lastModified)
        ? {
            etag: lastPageMetadata.etag ?? null,
            lastModified: lastPageMetadata.lastModified ?? null
          }
        : undefined;

    const head = await httpHead(
      CONFIG.baseUrl,
      CONFIG.userAgent,
      CONFIG.requestTimeoutMs,
      condition
    );

    if (head.status === 304) {
      return;
    }

    const metadata = buildMetadata(head.headers);
    const previousSignature = lastPageMetadata?.signature ?? null;
    const nextSignature = metadata.signature;

    if (!previousSignature) {
      applyMetadata(metadata);
      return;
    }

    if (!nextSignature) {
      // Lost signature data; fall back to full refresh to stay safe.
      await refreshNow(log, true);
      return;
    }

    if (nextSignature !== previousSignature) {
      log.info(
        { previousSignature, nextSignature },
        'Remote prize-bond page changed; triggering refresh.'
      );
      await refreshNow(log, true, metadata);
    } else {
      applyMetadata(metadata);
    }
  } catch (err) {
    log.warn({ err }, 'HEAD probe failed; will retry on next interval.');
  }
}

export async function refreshNow(
  log: pino.Logger,
  force = false,
  pageMetadata?: PageMetadata | null
): Promise<void> {
  log.info('Checking for prize-bond updates…');

  let result: ScrapeResult | undefined;
  try {
    result = await getLast8Draws();
  } catch (err) {
    log.error({ err }, 'Failed to load draw list');
    return;
  }

  if (!result) {
    log.warn('No scrape result returned.');
    return;
  }

  const last8 = result.draws;
  if (!Array.isArray(last8) || last8.length === 0) {
    log.warn('No draws found on BB page.');
    return;
  }

  const newestLabel = last8[0]?.title?.trim();
  if (!newestLabel) {
    log.warn('Newest draw label missing; aborting refresh.');
    return;
  }

  if (!force && PrizeBondStore.latestLabel === newestLabel) {
    log.info({ latest: newestLabel }, 'No new draw yet. Skipping refresh.');
    return;
  }

  log.info(
    {
      newest: newestLabel,
      pagePdfUrls: result.pagePdfUrls.length,
      rawHtmlLength: result.rawHtmlLength,
    },
    force
      ? 'Forced refresh initiated…'
      : 'New draw detected. Refreshing dataset…'
  );

  const harvested = [];
  for (const d of last8) {
    try {
      harvested.push(await harvestDraw(d, result.pagePdfUrls));
    } catch (err) {
      harvested.push({
        label: d.title,
        pdfUrl: d.url ?? null,
        count: 0,
        numbers: [],
      });
      log.warn(
        { err, label: d.title },
        'Failed to harvest a draw; added placeholder'
      );
    }
  }

  PrizeBondStore.draws = harvested;
  PrizeBondStore.latestLabel = newestLabel;
  rebuildIndex();

  try {
    await saveCache(CONFIG.cachePath);
    log.info({ cachePath: CONFIG.cachePath }, 'Cache saved.');
  } catch (err) {
    log.warn({ err }, 'Failed to save cache');
  }

  log.info(
    {
      draws: harvested.map(d => ({
        label: d.label,
        count: d.count,
        pdfUrl: d.pdfUrl,
      })),
    },
    'Refresh complete.'
  );

  await ensureMetadata(log, pageMetadata);
}

export function scheduleRefresh(log: pino.Logger): void {
  cron.schedule(CONFIG.refreshCron, () => void refreshNow(log, false));
  cron.schedule(CONFIG.lightCheckCron, () => void performLightweightCheck(log));
}
