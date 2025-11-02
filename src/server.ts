import express from 'express'
import pino from 'pino'
import pinoHttp from 'pino-http'
import type { Logger as PinoLogger } from 'pino'

import rateLimit from 'express-rate-limit'
import { expandInput } from './utils.js'
import { PrizeBondStore } from './store.js'
import { refreshNow } from './refresh.js'
import { CONFIG } from './config.js'
import { saveCache } from './cache.js'
import { getLast8Draws } from './scrape.js'

export function createApp() {
  const app = express()
  const log = pino({
    level: process.env.LOG_LEVEL ?? 'info',
  }) as unknown as PinoLogger

  app.use(pinoHttp({ logger: log } as any))
  app.use(express.json())

  // Rate limit only on /api/check
  const checkLimiter = rateLimit({
    windowMs: 60_000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
  app.use('/api/check', checkLimiter)

  app.get('/api/meta', (_req, res) => {
    res.json({
      latestLabel: PrizeBondStore.latestLabel,
      draws: PrizeBondStore.draws.map((d, i) => ({
        index: i,
        label: d.label,
        pdfUrl: d.pdfUrl,
        winnersIndexed: d.count,
      })),
    })
  })

  app.get('/api/check', (req, res) => {
    const q = String(req.query.numbers ?? '').trim()
    if (!q)
      return res.status(400).json({ error: 'Provide numbers query parameter.' })

    const inputs = expandInput(q)
    const results = inputs.map(number => {
      const matches: { draw: string; pdfUrl: string | null }[] = []
      for (const d of PrizeBondStore.draws) {
        if (d.numbers.length && d.numbers.includes(number)) {
          matches.push({ draw: d.label, pdfUrl: d.pdfUrl })
        }
      }
      return { number, isWinner: matches.length > 0, matches }
    })

    res.json({ queried: inputs.length, results })
  })

  // This helps you confirm what the scraper sees on the live page.
  app.get('/api/debug', async (_req, res) => {
    try {
      const s = await getLast8Draws()
      res.json({
        draws: s.draws,
        pagePdfUrls: s.pagePdfUrls,
        rawHtmlLength: s.rawHtmlLength,
      })
    } catch (e) {
      res.status(500).json({ error: 'debug failed', detail: String(e) })
    }
  })

  // Manual refresh endpoints
  app.post('/api/refresh', async (req, res) => {
    const force = String(req.query.force ?? '').toLowerCase() === 'true'
    await refreshNow(req.log as unknown as pino.Logger, force)
    try {
      await saveCache(CONFIG.cachePath)
    } catch {}
    res.json({ ok: true, forced: force, latest: PrizeBondStore.latestLabel })
  })

  app.post('/api/refresh/force', async (req, res) => {
    await refreshNow(req.log as unknown as pino.Logger, true)
    try {
      await saveCache(CONFIG.cachePath)
    } catch {}
    res.json({ ok: true, forced: true, latest: PrizeBondStore.latestLabel })
  })

  // Health
  app.get('/health', (_req, res) => res.json({ ok: true }))

  return { app, log }
}
