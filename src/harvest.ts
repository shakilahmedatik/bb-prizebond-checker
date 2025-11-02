// src/harvest.ts
import pdfParse from 'pdf-parse'
import * as cheerio from 'cheerio'
import { httpGet, normalizeBond } from './utils.js'
import { CONFIG } from './config.js'
import type { DrawLink, HarvestedDraw } from './types.js'

/** Try to match digits split by spaces/newlines: e.g., "0 1 2 3 4 5 6" → "0123456" */
function pullSevenDigitNumbers(text: string): string[] {
  const results = new Set<string>()

  // 1) Simple 7-in-a-row
  const direct = text.match(/\b\d{7}\b/g) ?? []
  direct.forEach(n => results.add(normalizeBond(n)))

  // 2) Allow up to one whitespace between each digit (covers broken layout)
  // Example: 0 1 2 3 4 5 6  or  0\n1 2\n3 4 5 6
  const spaced = text.match(/\b\d(?:\s?\d){6}\b/g) ?? []
  for (const m of spaced) {
    const compact = m.replace(/\s+/g, '')
    if (/^\d{7}$/.test(compact)) results.add(normalizeBond(compact))
  }

  return [...results]
}

async function parsePdfForNumbers(buf: Buffer): Promise<string[]> {
  const data = await pdfParse(buf)
  const text = data.text ?? ''
  const set = new Set(pullSevenDigitNumbers(text))
  return [...set]
}

/** If the draw item is an HTML page, try to find a PDF link within it (anchor/iframe/embed) */
async function findPdfFromHtmlPage(url: string): Promise<string | null> {
  const html = (
    await httpGet(url, CONFIG.userAgent, CONFIG.requestTimeoutMs)
  ).toString('utf8')
  const $ = cheerio.load(html)

  // Priority: anchors
  let pdfHref = $('a[href$=".pdf"]').first().attr('href')
  if (!pdfHref) {
    // Fallback: iframe/embed
    pdfHref =
      $('iframe[src$=".pdf"], embed[src$=".pdf"]').first().attr('src') ||
      undefined
  }
  if (!pdfHref) return null
  try {
    return new URL(pdfHref, url).href
  } catch {
    return null
  }
}

/** Extract an ordinal number from "121st Draw (...)" → 121 */
function extractOrdinalNumber(label: string): number | null {
  const m = label.match(/^(\d+)(?:st|nd|rd|th)\s+Draw/i)
  return m ? Number(m[1]) : null
}

/**
 * Choose a PDF for the draw:
 * 1) If draw.url is already a PDF → use it.
 * 2) Else if draw.url is an HTML page → look inside it.
 * 3) Else try to pick from pagePdfUrls by filename similarity (contains "121" or "121st").
 */
export async function pickPdfUrlForDraw(
  draw: DrawLink,
  pagePdfUrls: string[] = []
): Promise<string | null> {
  // Case 1
  if (draw.url && /\.pdf(\?|$)/i.test(draw.url)) return draw.url

  // Case 2
  if (draw.url) {
    const found = await findPdfFromHtmlPage(draw.url)
    if (found) return found
  }

  // Case 3: pick by filename containing ordinal
  const ord = extractOrdinalNumber(draw.title)
  if (!ord) return null

  // Build candidates by filename containing ord like "121", "121st"
  const ordStr = String(ord)
  const candidates = pagePdfUrls.filter(u => {
    const lower = u.toLowerCase()
    return (
      lower.includes(`${ordStr}.pdf`) ||
      lower.includes(`${ordStr}st`) ||
      lower.includes(`${ordStr}nd`) ||
      lower.includes(`${ordStr}rd`) ||
      lower.includes(`${ordStr}th`) ||
      lower.includes(`draw${ordStr}`) ||
      lower.includes(`${ordStr}draw`)
    )
  })

  // Prefer the shortest filename (heuristic)
  candidates.sort((a, b) => a.length - b.length)
  return candidates[0] ?? null
}

export async function harvestDraw(
  draw: DrawLink,
  pagePdfUrls: string[] = []
): Promise<HarvestedDraw> {
  const pdfUrl = await pickPdfUrlForDraw(draw, pagePdfUrls)

  let numbers: string[] = []
  if (pdfUrl) {
    try {
      const buf = await httpGet(
        pdfUrl,
        CONFIG.userAgent,
        CONFIG.requestTimeoutMs
      )
      numbers = await parsePdfForNumbers(buf)
    } catch {
      numbers = []
    }
  }

  return {
    label: draw.title,
    pdfUrl: pdfUrl ?? null,
    count: numbers.length,
    numbers,
  }
}
