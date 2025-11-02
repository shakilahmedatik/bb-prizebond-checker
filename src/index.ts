import { createApp } from './server.js';
import { refreshNow, scheduleRefresh } from './refresh.js';
import { CONFIG } from './config.js';
import { loadCache } from './cache.js';

const { app, log } = createApp();

app.listen(CONFIG.port, async () => {
  log.info(`Server listening on :${CONFIG.port}`);

  const loaded = await loadCache(CONFIG.cachePath);
  if (loaded) {
    log.info({ cachePath: CONFIG.cachePath }, 'Cache loaded on boot.');
  } else {
    log.info('No cache found or invalid cache; will build fresh.');
  }

  await refreshNow(log);
  scheduleRefresh(log);
});
