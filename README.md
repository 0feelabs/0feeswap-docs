# 0FEE — public documentation

0FEE is a non-custodial swap interface for six EVM chains with a **0% platform fee**. It runs
entirely in the browser, holds no funds and deploys no contract: every call is made by the
user's own wallet to a public third-party router or bridge contract.

- Site — https://0feeswap.com
- Security page — https://0feeswap.com/security/
- Terms — https://0feeswap.com/terms/ · Privacy — https://0feeswap.com/privacy/
- X — https://x.com/0feeswap_com · Telegram — https://t.me/zerofeeswap
- Contact — contact@0feeswap.com (security, legal, general) · ads@0feeswap.com (advertising)

## What it does

A trader connects a wallet, picks a chain and a pair, gets a quote and signs. Three modes:

| Mode | Route | Target contract |
|---|---|---|
| Same-chain, best route | aggregated on-chain liquidity | LI.FI diamond |
| Same-chain, direct pool | Uniswap V2 / PancakeSwap V2 | that chain's V2 router |
| Cross-chain | bridge and swap in one flow | LI.FI diamond |

Any ERC-20 or BEP-20 token can be imported by contract address. `symbol()` and `decimals()`
are read from the token contract itself, so the address is the identity, not the ticker.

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

## Fee model

- **Platform fee 0%** on every swap. The quote is requested with no integrator fee parameter,
  so no fee can be added anywhere in the route.
  - **What a user still pays:** network gas, plus any pool or bridge protocol fee, both itemised
    in the quote before signing.
    - **Revenue:** one sponsored featured-token placement, billed flat — $99 per week, $299 for
      four weeks. No commission on volume and no paid ranking of routes.

      ## What 0FEE cannot do

      No private key or seed phrase is ever requested or transmitted. There is no application
      server, no user database, no deposit address and no pooled balance. So the interface cannot
      start a transaction, hold or move a token, block, reverse or modify a swap, recover a key, or
      withdraw from a wallet. An approval covers the exact swap amount, never an unlimited
      allowance, and the spender is always the third-party router or the LI.FI diamond.

      ## Audit status

      No independent third-party audit has been commissioned. That is stated plainly rather than
      implied, and no certificate is claimed. What can be checked instead: the security page lists
      every network request the page makes and every contract address it can ask a wallet to call.

      ## Network requests

      | Purpose | Destination |
      |---|---|
      | Quotes and routes | LI.FI API (li.quest) |
      | Balances and token details | public RPC nodes for the six chains |
      | Signing | the user's own wallet, extension or WalletConnect |
      | Page delivery | Cloudflare, with cookieless aggregate analytics |

      ## Corrections

      If anything here disagrees with the live site or with what a transaction actually does, write
      to contact@0feeswap.com. The site's behaviour wins, and this repository will be corrected.




