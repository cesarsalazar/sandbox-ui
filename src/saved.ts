// What an app keeps on the phone between launches, so an installed app opens
// on what it showed last instead of a blank screen: lists in IndexedDB, and
// people's photos in the service worker's photo store (pwa/sw.js).
//
// Everything saved belongs to the person signed in: read gives back only what
// was saved for the same person, and signing out must call wipe. Show what's
// saved at once, then fetch a fresh copy and save that.
//
// Browser only. Where IndexedDB or the photo store isn't there (a private
// window, a page without the service worker), reads find nothing and the rest
// does nothing, so the app works as if nothing had been saved.

const DB = "sandbox-saved";
const STORE = "saved";
// The service worker's photo store; pwa/sw.js has the same name.
export const PHOTO_STORE = "sandbox-photos";

type Saved = { owner: string; at: number; value: unknown };

let opening: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  opening ??= new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return opening;
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return open().then(
    (db) =>
      db
        ? new Promise<T | null>((resolve) => {
            try {
              const req = work(db.transaction(STORE, mode).objectStore(STORE));
              req.onsuccess = () => resolve(req.result);
              req.onerror = () => resolve(null);
            } catch {
              resolve(null);
            }
          })
        : null
  );
}

export const savedList = {
  // What was saved under key for this person, and when; null if nothing was,
  // or it was saved for someone else.
  async read<T>(key: string, owner: string): Promise<{ value: T; at: number } | null> {
    const found = (await run("readonly", (s) => s.get(key))) as Saved | undefined | null;
    if (!found || found.owner !== owner) return null;
    return { value: found.value as T, at: found.at };
  },

  async write(key: string, owner: string, value: unknown): Promise<void> {
    const record: Saved = { owner, at: Date.now(), value };
    await run("readwrite", (s) => s.put(record, key));
  },

  // Everything saved: every list, and every photo. For signing out, and for
  // when the server says no one is signed in.
  async wipe(): Promise<void> {
    await Promise.all([
      run("readwrite", (s) => s.clear()),
      typeof caches === "undefined" ? null : caches.delete(PHOTO_STORE).catch(() => false),
    ]);
  },
};

// Keep exactly these photos on the phone: fetch the ones not kept yet, a few
// at a time, and drop kept ones that aren't among them (a changed photo has a
// new address, so the old one goes). Pass every photo any of the app's saved
// lists shows, not one list's, or the others' photos are dropped. Only with a
// service worker to show them; otherwise it does nothing.
export async function keepPhotos(urls: string[]): Promise<void> {
  if (typeof caches === "undefined" || !navigator.serviceWorker?.controller) return;
  const store = await caches.open(PHOTO_STORE);
  const wanted = new Set(urls);
  const kept = new Set<string>();
  for (const req of await store.keys()) {
    if (wanted.has(req.url)) kept.add(req.url);
    else await store.delete(req);
  }
  const missing = [...wanted].filter((url) => !kept.has(url));
  const AT_ONCE = 4;
  for (let i = 0; i < missing.length; i += AT_ONCE) {
    await Promise.all(
      missing.slice(i, i + AT_ONCE).map((url) =>
        fetch(url, { mode: "cors", credentials: "omit" })
          .then((res) => (res.ok ? store.put(url, res) : undefined))
          .catch(() => {})
      )
    );
  }
}
