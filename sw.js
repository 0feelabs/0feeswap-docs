/* 0FEE — service worker (2026-11-28)
 *
 * Purpose: make the site installable as a home-screen app and keep a readable
 * card for the rare case where a page load happens with no network.
 *
 * Safety rules (the swap must never see a stale answer):
 *   - only GET requests are looked at; eth_sendTransaction, eth_call, RPC POSTs
 *     and every other write pass straight through untouched;
 *   - only same-origin page loads (mode === "navigate") are handled at all;
 *     RPC endpoints, the aggregator quote API, the WalletConnect relay and any
 *     other cross-origin traffic are never intercepted or cached;
 *   - nothing is ever stored: no precache, no runtime cache, no versioned
 *     responses. Assets, quotes and balances always come from the network.
 */
"use strict";

const OFFLINE_HTML = [
  "<!doctype html>",
  '<html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  "<title>0FEE — offline</title>",
  "<style>",
  "html,body{margin:0;height:100%;background:#070a12;color:#eef2f8;",
  "font-family:Inter,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Liberation Sans',system-ui,sans-serif}",
  ".w{max-width:420px;margin:0 auto;padding:22vh 24px 0;text-align:center}",
  ".m{width:56px;height:56px;border-radius:18px;margin:0 auto 18px;display:grid;place-items:center;",
  "background:linear-gradient(140deg,#00e08a,#12b4ff);color:#04150e;font-size:30px;font-weight:900}",
  "h1{margin:0 0 8px;font-size:20px;letter-spacing:-.02em}",
  "p{margin:0;color:#93a0b8;font-size:14px;line-height:1.6}",
  "button{margin-top:22px;border:0;border-radius:999px;padding:12px 22px;font-weight:700;font-size:14px;font-family:inherit;",
  "background:linear-gradient(135deg,#00e08a,#4bd6ff);color:#04150e;cursor:pointer}",
  "</style></head><body><div class=\"w\">",
  '<div class="m">0</div>',
  "<h1>No connection</h1>",
  "<p>0FEE needs the network to read quotes and to reach your wallet. Nothing was cached, so nothing is out of date.</p>",
  "<button onclick=\"location.reload()\">Try again</button>",
  "</div></body></html>"
].join("");

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (req.mode !== "navigate") return;
  if (url.pathname === "/sw.js" || url.pathname === "/manifest.webmanifest") return;

  event.respondWith(
    fetch(req).catch(() =>
      new Response(OFFLINE_HTML, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        }
      })
    )
  );
});
