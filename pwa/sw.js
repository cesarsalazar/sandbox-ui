// Sandbox's service worker for installed apps. Copy it to the app's public/
// folder as sw.js and register it once (see the README's "Installed app").
//
// It does two things:
//
// - When a page can't be reached because the phone has no connection, it
//   shows the app's offline page instead of the browser's error.
// - It keeps the small copies of people's photos (".../avatars/<name>-sm.jpg")
//   in a photo store, and shows them from there. A photo never changes under
//   the same name, so a kept one is never out of date. The app decides which
//   are kept: keepPhotos (sandbox-ui) fetches those not kept yet and drops the
//   rest, and savedList.wipe empties the store on sign-out.
//
// Pages and data aren't kept, so a deploy reaches people on their next visit
// as usual. Lists an app saves are in IndexedDB, and the app fetches them
// fresh behind what it saved.

const VERSION = "sandbox-offline-v1";
const OFFLINE_URL = "/offline";
// The photo store; sandbox-ui's PHOTO_STORE has the same name.
const PHOTOS = "sandbox-photos";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== PHOTOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// A person's small photo, wherever it's stored.
function isPhoto(url) {
  const { pathname } = new URL(url);
  return pathname.includes("/avatars/") && pathname.endsWith("-sm.jpg");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.open(VERSION).then((cache) => cache.match(OFFLINE_URL))),
    );
    return;
  }
  if (request.method === "GET" && isPhoto(request.url)) {
    event.respondWith(
      caches.open(PHOTOS).then((store) =>
        store.match(request.url).then(
          (kept) =>
            kept ||
            // Asked for with CORS, so the store holds the photo itself and
            // not an opaque answer, which browsers count as megabytes.
            fetch(request.url, { mode: "cors", credentials: "omit" })
              .then((res) => {
                if (res.ok) store.put(request.url, res.clone()).catch(() => {});
                return res;
              })
              .catch(() => fetch(request)),
        ),
      ),
    );
  }
});
