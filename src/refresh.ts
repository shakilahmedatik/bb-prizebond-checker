// src/refresh.ts (only the changed imports + getLast8Draws usage + harvest call)
import cron from 'node-cron'
import { getLast8Draws } from './scrape.js' // returns ScrapeResult now
import { harvestDraw } from './harvest.js'
import { PrizeBondStore, rebuildIndex } from './store.js'
import { CONFIG } from './config.js'
import { saveCache } from './cache.js'
import type pino from 'pino'
import { ScrapeResult } from './types.js'

export async function refreshNow(
  log: pino.Logger,
  force = false
): Promise<void> {
  log.info('Checking for prize-bond updates…')

  let result: ScrapeResult | undefined
  try {
    result = await getLast8Draws()
  } catch (err) {
    log.error({ err }, 'Failed to load draw list')
    return
  }

  if (!result) {
    log.warn('No scrape result returned.')
    return
  }

  const last8 = result.draws
  if (!Array.isArray(last8) || last8.length === 0) {
    log.warn('No draws found on BB page.')
    return
  }

  const newestLabel = last8[0]?.title?.trim()
  if (!newestLabel) {
    log.warn('Newest draw label missing; aborting refresh.')
    return
  }

  if (!force && PrizeBondStore.latestLabel === newestLabel) {
    log.info({ latest: newestLabel }, 'No new draw yet. Skipping refresh.')
    return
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
  )

  const harvested = []
  for (const d of last8) {
    try {
      harvested.push(await harvestDraw(d, result.pagePdfUrls))
    } catch (err) {
      harvested.push({
        label: d.title,
        pdfUrl: d.url ?? null,
        count: 0,
        numbers: [],
      })
      log.warn(
        { err, label: d.title },
        'Failed to harvest a draw; added placeholder'
      )
    }
  }

  PrizeBondStore.draws = harvested
  PrizeBondStore.latestLabel = newestLabel
  rebuildIndex()

  try {
    await saveCache(CONFIG.cachePath)
    log.info({ cachePath: CONFIG.cachePath }, 'Cache saved.')
  } catch (err) {
    log.warn({ err }, 'Failed to save cache')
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
  )
}

export function scheduleRefresh(log: pino.Logger): void {
  cron.schedule(CONFIG.refreshCron, () => void refreshNow(log, false))
}
