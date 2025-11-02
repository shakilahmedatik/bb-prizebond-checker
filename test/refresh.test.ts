import { describe, it, expect, vi, beforeEach } from 'vitest'
import { refreshNow } from '../src/refresh.js'
import * as scrape from '../src/scrape.js'
import * as harvest from '../src/harvest.js'
import { PrizeBondStore } from '../src/store.js'
import pino from 'pino'

const log = pino({ level: 'silent' })

describe('refresh skip logic', () => {
  beforeEach(() => {
    PrizeBondStore.draws = []
    PrizeBondStore.latestLabel = null
  })

  it('skips when newest label unchanged', async () => {
    vi.spyOn(scrape, 'getLast8Draws').mockResolvedValue([
      { title: '121st Draw (30th October 2025)', url: null },
    ] as any)
    vi.spyOn(harvest, 'harvestDraw').mockResolvedValue({
      label: '121st Draw (30th October 2025)',
      pdfUrl: null,
      count: 0,
      numbers: [],
    } as any)

    await refreshNow(log, false)
    expect(PrizeBondStore.latestLabel).toBe('121st Draw (30th October 2025)')

    const harvestSpy = vi.spyOn(harvest, 'harvestDraw')
    await refreshNow(log, false)
    expect(harvestSpy).not.toHaveBeenCalled()
  })

  it('forces refresh when force=true', async () => {
    vi.spyOn(scrape, 'getLast8Draws').mockResolvedValue([
      { title: '121st Draw (30th October 2025)', url: null },
    ] as any)
    vi.spyOn(harvest, 'harvestDraw').mockResolvedValue({
      label: '121st Draw (30th October 2025)',
      pdfUrl: null,
      count: 0,
      numbers: [],
    } as any)

    await refreshNow(log, false)
    const harvestSpy = vi.spyOn(harvest, 'harvestDraw')
    await refreshNow(log, true)
    expect(harvestSpy).toHaveBeenCalled()
  })
})
