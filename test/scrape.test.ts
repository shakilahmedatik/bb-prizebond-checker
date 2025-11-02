import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import * as utils from '../src/utils.js'
import { getLast8Draws } from '../src/scrape.js'
import { ScrapeResult } from '../src/types.js'

const sampleHtml = `
  <div>121st Draw (30th October 2025)</div>
  <a href="result121.pdf">121st Draw (30th October 2025)</a>
  <div>120th Draw (31st July 2025)</div>
  <div>119th Draw (30th April 2025)</div>
  <div>118th Draw (02nd February 2025)</div>
  <div>117th Draw (31st October 2024)</div>
  <div>116th Draw (31st July 2024)</div>
  <div>115th Draw (30th April 2024)</div>
  <div>114th Draw (31st January 2024)</div>
`

describe('scrape', () => {
  beforeAll(() => {
    vi.spyOn(utils, 'httpGet').mockResolvedValue(
      Buffer.from(sampleHtml, 'utf8')
    )
  })

  afterAll(() => {
    vi.restoreAllMocks()
  })

  it('extracts last 8 draw titles', async () => {
    const { draws } = await getLast8Draws()
    expect(draws.length).toBeGreaterThan(0)
    expect(draws[0]?.title).toMatch(/121st Draw/)
  })
})
