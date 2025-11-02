import { describe, it, expect } from 'vitest'
import { saveCache, loadCache } from '../src/cache.js'
import { PrizeBondStore } from '../src/store.js'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

describe('cache', () => {
  it('saves and loads PrizeBondStore', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bbp-'))
    const path = join(dir, 'cache.json')

    PrizeBondStore.latestLabel = '121st Draw (30th October 2025)'
    PrizeBondStore.draws = [
      {
        label: '121st Draw (30th October 2025)',
        pdfUrl: null,
        count: 1,
        numbers: ['0123456'],
      } as any,
    ]

    await saveCache(path)

    // wipe in-memory
    PrizeBondStore.latestLabel = null
    PrizeBondStore.draws = [] as any

    const ok = await loadCache(path)
    expect(ok).toBe(true)
    expect(PrizeBondStore.latestLabel).toBe('121st Draw (30th October 2025)')
    expect(PrizeBondStore?.draws[0]?.numbers).toContain('0123456')

    await rm(dir, { recursive: true, force: true })
  })
})
