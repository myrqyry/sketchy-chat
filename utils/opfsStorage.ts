/** Persistent cache for regenerable sketchy emotes and badges only. */
import { decodeCacheRecord, encodeCacheRecord, selectCacheEvictions, type CacheFileInfo } from './opfsCodec';

const ASSET_DIR = 'sketchy_assets';
const SOFT_CEILING = 64 * 1024 * 1024;
const LOW_WATER = 48 * 1024 * 1024;
const CHECK_BYTES = 4 * 1024 * 1024;
const MAX_QUEUED_WRITES = 16;
const MAX_RECORD_BYTES = 16 * 1024 * 1024;
let writtenSinceCheck = CHECK_BYTES;
let writesSinceCheck = 32;
let queuedWrites = 0;
let mutations = Promise.resolve();

const sanitizeKey = (key: string): string =>
  key.replace(/https?:\/\//g, '').replace(/\?.*$/g, '')
    .replace(/[^a-z0-9]/gi, '_').toLowerCase().slice(0, 128);

const getAssetDir = async (): Promise<FileSystemDirectoryHandle> => {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(ASSET_DIR, { create: true });
};

type IterableDirectory = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemHandle>;
};

async function listFiles(dir: FileSystemDirectoryHandle): Promise<CacheFileInfo[]> {
  const files: CacheFileInfo[] = [];
  for await (const entry of (dir as IterableDirectory).values()) {
    if (entry.kind !== 'file' || !/^[a-z0-9_]+\.json$/i.test(entry.name)) continue;
    try {
      const file = await (entry as FileSystemFileHandle).getFile();
      files.push({ name: entry.name, bytes: file.size, modified: file.lastModified });
    } catch {
      // Another tab may have removed this regenerable entry.
    }
  }
  return files;
}

function mutate(action: () => Promise<void>): Promise<void> {
  const next: Promise<void> = mutations.then(async () => {
    // Serialize mutations across tabs when Web Locks is available.
    const locks = (navigator as Navigator & { locks?: LockManager }).locks as LockManager | undefined;
    if (locks !== undefined) {
      await locks.request('sketchy-assets-cache', action);
    } else {
      await action();
    }
  });
  mutations = next.catch(() => undefined);
  return next;
}

async function prune(dir: FileSystemDirectoryHandle, keep: string): Promise<void> {
  const entries = await listFiles(dir);
  for (const victim of selectCacheEvictions(entries, SOFT_CEILING, LOW_WATER, keep)) {
    try {
      await dir.removeEntry(victim);
    } catch {
      // An independently opened cache file may already be gone or locked.
    }
  }
  writtenSinceCheck = 0;
  writesSinceCheck = 0;
}

/** Cache writes are best effort; never queue unbounded rendered images. */
export const saveToOpfs = async (key: string, data: unknown): Promise<void> => {
  if (queuedWrites >= MAX_QUEUED_WRITES) return;
  queuedWrites++;
  try {
    await mutate(async () => {
      const bytes = await encodeCacheRecord(data);
      const dir = await getAssetDir();
      const fileName = sanitizeKey(key) + '.json';
      const handle = await dir.getFileHandle(fileName, { create: true });
      const writable = await handle.createWritable();
      try {
        await writable.write(bytes);
        await writable.close();
      } catch (error) {
        await writable.abort().catch(() => undefined);
        throw error;
      }
      writtenSinceCheck += bytes.length;
      writesSinceCheck++;
      if (writtenSinceCheck >= CHECK_BYTES || writesSinceCheck >= 32) await prune(dir, fileName);
    });
  } catch (error) {
    console.warn('Failed to save to OPFS cache:', error);
  } finally {
    queuedWrites--;
  }
};

export const loadFromOpfs = async <T>(key: string): Promise<T | null> => {
  try {
    const dir = await getAssetDir();
    const handle = await dir.getFileHandle(sanitizeKey(key) + '.json');
    const file = await handle.getFile();
    if (file.size > MAX_RECORD_BYTES) return null;
    return await decodeCacheRecord<T>(new Uint8Array(await file.arrayBuffer()));
  } catch {
    // Missing, unavailable, legacy unsupported, or corrupt: regenerate.
    return null;
  }
};

/** Clear only the generated asset directory, after any earlier queued writes. */
export const clearOpfsCache = async (): Promise<void> => {
  try {
    await mutate(async () => {
      const root = await navigator.storage.getDirectory();
      try {
        await root.removeEntry(ASSET_DIR, { recursive: true });
      } catch (error) {
        if (!(error instanceof DOMException) || error.name !== 'NotFoundError') throw error;
      }
      await root.getDirectoryHandle(ASSET_DIR, { create: true });
      writtenSinceCheck = CHECK_BYTES;
      writesSinceCheck = 32;
    });
  } catch (error) {
    console.warn('Failed to clear OPFS cache:', error);
  }
};

/** Physical cache bytes, including old uncompressed generated records. */
export const getOpfsUsage = async (): Promise<number> => {
  try {
    await mutations;
    const entries = await listFiles(await getAssetDir());
    return entries.reduce((sum, entry) => sum + entry.bytes, 0);
  } catch {
    return 0;
  }
};
