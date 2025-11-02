export const CONFIG = {
  baseUrl: 'https://www.bb.org.bd/en/index.php/Investfacility/prizebond',
  userAgent: 'Mozilla/5.0 (compatible; PrizeBondBot/2.0; +https://example.com)',
  refreshCron: process.env.REFRESH_CRON ?? '0 3 * * *', // daily full refresh
  lightCheckCron: process.env.LIGHT_CHECK_CRON ?? '0 */3 * * *', // HEAD probe every 3 hours
  maxDraws: 8,
  requestTimeoutMs: 20000,
  port: parseInt(process.env.PORT ?? '3000', 10),
  cachePath: process.env.CACHE_PATH ?? './cache/prizebond-cache.json'
} as const;
