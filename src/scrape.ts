// src/scrape.ts
import * as cheerio from 'cheerio'
import { httpGet } from './utils.js'
import { CONFIG } from './config.js'
import type { DrawLink, ScrapeResult } from './types.js'

/** Scrape the BB page for "Last 8 Prizebond Draw" titles/links + collect any .pdf URLs from any attribute. */
export async function getLast8Draws(): Promise<ScrapeResult> {
  const buf = await httpGet(
    CONFIG.baseUrl,
    CONFIG.userAgent,
    CONFIG.requestTimeoutMs
  )
  const html = buf.toString('utf8')
  const $ = cheerio.load(html)

  // 1) Find draw lines
  const raw: DrawLink[] = []
  $('a, li, p, div, span, strong, b').each((_, el) => {
    const text = $(el).text().trim()
    if (/^\d+(st|nd|rd|th)\s+Draw\s*\(.+\d{4}\)/i.test(text)) {
      // Prefer a direct PDF link if present on this element, else keep null
      const href = ($(el).attr('href') || '').trim()
      const src = ($(el).attr('src') || '').trim()
      const direct = href || src || null
      const url = direct ? new URL(direct, CONFIG.baseUrl).href : null
      raw.push({ title: text, url })
    }
  })

  // De-dup + slice
  const seen = new Set<string>()
  const uniq: DrawLink[] = []
  for (const d of raw) {
    if (seen.has(d.title)) continue
    seen.add(d.title)
    uniq.push(d)
  }
  const draws = uniq.slice(0, CONFIG.maxDraws)

  // 2) Collect ANY .pdf from any attribute (href/src/data-*)
  const pdfSet = new Set<string>()

  // All elements, scan all attributes
  $('*').each((_i, el) => {
    const attribs =
      (el as unknown as { attribs?: Record<string, string> }).attribs || {}
    for (const [k, v] of Object.entries(attribs)) {
      if (typeof v === 'string' && v.toLowerCase().includes('.pdf')) {
        try {
          pdfSet.add(new URL(v, CONFIG.baseUrl).href)
        } catch {
          /* ignore bad URLs */
        }
      }
    }
  })

  // Also scan inline scripts for .pdf substrings (JS-injected iframes)
  $('script').each((_i, el) => {
    const code = $(el).html() || ''
    const matches = code.match(/["'`](.+?\.pdf(?:\?.*?)?)["'`]/gi) || []
    for (const m of matches) {
      const rawPath = m.replace(/^["'`]|["'`]$/g, '')
      try {
        pdfSet.add(new URL(rawPath, CONFIG.baseUrl).href)
      } catch {
        /* ignore */
      }
    }
  })

  return {
    draws,
    pagePdfUrls: [...pdfSet],
    rawHtmlLength: html.length,
  }
}
