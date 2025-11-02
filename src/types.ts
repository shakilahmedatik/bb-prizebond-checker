export interface DrawLink {
  title: string // e.g., "121st Draw (30th October 2025)"
  url: string | null // direct PDF or an HTML page that contains a PDF
}

export interface HarvestedDraw {
  label: string
  pdfUrl: string | null
  count: number
  numbers: string[] // normalized 7-digit strings
}

export interface ScrapeResult {
  draws: DrawLink[]
  pagePdfUrls: string[] // all .pdf links found anywhere on the page
  rawHtmlLength: number
}
