'use strict';

const scope = self.registration.scope;
const home = new URL('index.html', scope).href;
const splitAnswerSheets = new Set([5,9,12,15,21,23,24]);
const exercisePages = Array.from({length:48}, (_, index) => 'p' + (155 + index));
const answerPages = Array.from({length:24}, (_, index) => index + 1).flatMap(number =>
  splitAnswerSheets.has(number) ? ['a' + number + '-1', 'a' + number + '-2'] : ['a' + number + '-1']
);
const assets = new Set([
  'manifest.webmanifest',
  'study-icon.svg',
  ...[...exercisePages, ...answerPages].map(page => 'math-homework/' + page + '.jpg')
].map(path => new URL(path, scope).href));
const cachePrefix = 'study-trial-offline:' + scope + ':';
const cacheName = cachePrefix + '4';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([home, ...assets].map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (request.mode === 'navigate' && (url.href === scope || url.href === home)) {
    event.respondWith(loadPage(request));
  } else if (assets.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(url.href)) ?? fetch(request)));
  }
});

async function loadPage(request) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      await cache.put(home, response.clone()).catch(() => {});
      return response;
    }
    return (await cache.match(home)) ?? response;
  } catch {
    return (await cache.match(home)) ?? Response.error();
  }
}
