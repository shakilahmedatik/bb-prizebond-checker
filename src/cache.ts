import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PrizeBondStore, rebuildIndex } from './store.js';
import type { HarvestedDraw } from './types.js';

export interface CacheFile {
  schema: 1;
  latestLabel: string | null;
  draws: HarvestedDraw[];
  savedAt: string; // ISO
}

export async function loadCache(path: string): Promise<boolean> {
  try {
    const buf = await readFile(path);
    const data = JSON.parse(buf.toString()) as CacheFile;
    if (data?.schema !== 1 || !Array.isArray(data.draws)) return false;

    PrizeBondStore.draws = data.draws;
    PrizeBondStore.latestLabel = data.latestLabel ?? null;
    rebuildIndex();
    return true;
  } catch {
    return false;
  }
}

export async function saveCache(path: string): Promise<void> {
  const payload: CacheFile = {
    schema: 1,
    latestLabel: PrizeBondStore.latestLabel,
    draws: PrizeBondStore.draws,
    savedAt: new Date().toISOString()
  };

  const dir = dirname(path);
  await mkdir(dir, { recursive: true });
  await writeFile(path, JSON.stringify(payload));
}
