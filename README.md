# 0FEE — interface source and public documentation

0FEE is a non-custodial swap interface for six EVM chains with a **0% platform fee**. It runs
entirely in the browser, holds no funds and deploys no contract: every call is made by the
user's own wallet to a public third-party router or bridge contract.

- Site — https://0feeswap.com
- Security page — https://0feeswap.com/security/
- Terms — https://0feeswap.com/terms/ · Privacy — https://0feeswap.com/privacy/
- X — https://x.com/0feeswap_com · Telegram — https://t.me/zerofeeswap
- Contact — contact@0feeswap.com (security, legal, general) · ads@0feeswap.com (advertising)

## What is in this repository

This is the source of the page that is actually served, not a description of it. The same files
are uploaded to the CDN that serves https://0feeswap.com, so the paths below are also the site's
URL paths.

| Path | What it is |
|---|---|
| `index.html` | the swap interface |
| `assets/app.js` | quote, approval and execution logic |
| `assets/config.js` | brand, routing and fee configuration |
| `assets/chains.js` | the six chains, their V2 routers and factories |
| `assets/walletconnect.js`, `assets/vendor/` | wallet connection, QR rendering, the WalletConnect provider bundle |
| `assets/app.css`, `assets/lang.css`, `assets/legal.css` | styles |
| `terms/`, `privacy/`, `security/`, `advertise/`, `about/` | the trust pages |
| `ja/`, `zh/`, `es/`, `ar/`, `id/`, `vi/` | localized introductions |
| `manifest.webmanifest`, `sw.js` | home-screen app manifest and its service worker |
| `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml`, `.well-known/security.txt` | machine-readable files for crawlers and answer engines |

There is nothing else to include. The project has no application server, no build step with
hidden inputs, no key and no secret: the whole interface is HTML, CSS and browser JavaScript,
and every value it uses is public by design (public RPC endpoints, the LI.FI API, and the
router addresses listed below). The CDN's own edge configuration — response headers and a
pass-through worker — is deployment configuration and is not part of this source tree.

Third-party bundles under `assets/vendor/` keep their upstream notices and licenses: the QR
generator (`qrcode.js`, Copyright (c) 2009 Kazuhiko Arase, MIT) and the WalletConnect / Reown
Ethereum provider (`wc-provider.mjs`, MIT/Apache-2.0 as stated inside the file). Nothing in
this repository grants a license to the rest of the source beyond reading it, unless a separate
license says otherwise.

## What it does

A trader connects a wallet, picks a chain and a pair, gets a quote and signs. Three modes:

| Mode | Route | Target contract |
|---|---|---|
| Same-chain, best route | aggregated on-chain liquidity | LI.FI diamond |
| Same-chain, direct pool | Uniswap V2 / PancakeSwap V2 | that chain's V2 router |
| Cross-chain | bridge and swap in one flow | LI.FI diamond |

Any ERC-20 or BEP-20 token can be imported by contract address. `symbol()` and `decimals()` are
read from the token contract itself, so the address is the identity, not the ticker.

## Chains and contracts

| Chain | ID | V2 router | V2 factory |
|---|---|---|---|
| Ethereum | 1 | `0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D` | `0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f` |
| BNB Chain | 56 | `0x10ED43C718714eb63d5aA57B78B54704E256024E` | `0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73` |
| Base | 8453 | `0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24` | `0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6` |
| Arbitrum One | 42161 | `0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24` | `0xf1D7CC64Fb4452F05c498126312eBE29f30Fbcf9` |
| Polygon | 137 | `0xedf6066a2b290C185783862C7F4776A2C8077AD1` | `0x9e5A52f57b3038F1B8EeE45F28b3C1967e22799C` |
| Optimism | 10 | `0x4A7b5Da61326A6379179b40d00F57E5bbDC962c2` | `0x0c3c1c532F1e39EdF36BE9Fe0bE1410313E074Bf` |

Aggregated and cross-chain routes point at the LI.FI diamond, the same address on all six
networks: `0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE`.

0FEE deploys no contract of its own. Those six routers and the diamond are the only swap
targets the interface can ask a wallet to call, and each address can be checked in a block
explorer: bytecode is present and the router's `factory()` call returns the factory beside it.

## Fee model — and where it sits in the code

**Platform fee 0%**, and the code says so in one place: `platformFeeBps: 0` in
`assets/config.js`.

**No `fee` parameter is transmitted to LI.FI.** `lifiUrl()` in `assets/app.js` is the only
place a quote request is built. It sends exactly these query parameters to
`https://li.quest/v1/quote`:

```
fromChain, toChain, fromToken, toToken, fromAmount, fromAddress, slippage,
integrator = CFG.lifiIntegrator ("0fee", a free tag with no fee attached),
allowSwitchChain
```

There is no `fee`, `integratorFee`, `feeBps` or `feeRecipient` field anywhere in the request,
so the interface has no channel through which it could attach an integrator fee to a route.
The result is rendered from the API's own response, including any fee the API itemises.

**The approval covers the exact swap amount, never an unlimited allowance.**
`approveIfNeeded(chainId, token, spender, amount)` in `assets/app.js` is the only function that
encodes an ERC-20 approval. It first calls `allowance(owner, spender)`; only when the existing
allowance is below the amount does it send `approve(spender, amount)`, where the caller passed
`amountIn = BigInt(q.amountInRaw)` — the `fromAmount` of the quote being signed. The calldata is
`sel.approve + encAddress(spender) + encUint(amount)`; `encUint` encodes that number as a
32-byte word, and the maximum uint is never used.

**The spender is a third-party target, not 0FEE.** For an aggregated or cross-chain route
`execute()` passes the quote's own `approvalAddress` (the LI.FI diamond); for a direct route it
passes that chain's V2 router from `assets/chains.js`.

What a user still pays: network gas, plus any pool or bridge protocol fee. Both come from the
route itself and are displayed before signing; 0FEE adds nothing to either.

Revenue: one sponsored featured-token placement, billed flat — $99 per week, $299 for four
weeks. No commission on volume and no paid ranking of routes.

## What 0FEE cannot do

No private key or seed phrase is ever requested or transmitted. There is no application
server, no user database, no deposit address and no pooled balance. So the interface cannot
start a transaction, hold or move a token, block, reverse or modify a swap, recover a key, or
withdraw from a wallet. An approval covers the exact swap amount, never an unlimited
allowance, and the spender is always the third-party router or the LI.FI diamond.

## Audit status

No independent third-party audit has been commissioned. That is stated plainly rather than
implied, and no certificate is claimed. What can be checked instead: the source in this
repository, and the security page, which lists every network request the page makes and every
contract address it can ask a wallet to call.

## Network requests

| Purpose | Destination |
|---|---|
| Quotes and routes | LI.FI API (li.quest) |
| Balances and token details | public RPC nodes for the six chains |
| Signing | the user's own wallet, extension or WalletConnect |
| Page delivery | Cloudflare, with cookieless aggregate analytics |

## Verifying a published file

The snapshot in this repository is the one that was uploaded to the CDN and is what
https://0feeswap.com serves. Commit `4a5406fd1438a980347129a05110b8f906183bc5` (2026-11-28)
introduced these files, and later changes to the interface are added as later commits, so
the commit history here is the page's change history.

```
# the script that builds quote requests and approvals, compared byte for byte
curl -s https://0feeswap.com/assets/app.js     | diff - assets/app.js
curl -s https://0feeswap.com/assets/config.js  | diff - assets/config.js
curl -s https://0feeswap.com/assets/chains.js  | diff - assets/chains.js

# SHA-256 at commit 4a5406f
8709520512fad172804563bcac03b8aa320632b7f2d78aabfab7c52bbe501933  index.html
c9fbbdd601974c6534785249f64285a0cf4db6a9fa2bf239172a94b864d6e189  assets/app.js
d5105557f17f7471184460087ad3187256d8e184c89b3f0b0f0e72a11e6dc0b9  assets/config.js
a0df0d0b0d14c351c1f2ae163355279ad9493112a2a3cbb9b60485fdc271c035  assets/chains.js
```

The HTML pages are also served as stored, with one edge transformation to be aware of: the CDN
obfuscates `mailto:` addresses it finds in the markup, so a byte diff of an `.html` file shows
that difference and nothing else. Reading the page source in a browser, or comparing the
page's text, is unaffected.

A quote request can be watched directly in the browser's network panel while the interface is
open: the request to `li.quest/v1/quote` carries the parameters listed under "Fee model", and
no fee field.

## Corrections

If anything here disagrees with the live site or with what a transaction actually does, write
to contact@0feeswap.com. The site's behaviour wins, and this repository will be corrected.
