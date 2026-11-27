# Security policy

0FEE is a static, non-custodial web interface. It holds no keys and no funds, and it deploys
no contract. Most classes of report, therefore, are about the page itself: what it loads, what
it asks a wallet to sign, and what it can be made to display.

## Reporting a vulnerability

Write to **contact@0feeswap.com** with:

- the URL or screen involved,
- what an attacker could do with it (for example: get a user to sign a transaction the page
  did not intend to propose, or make a quote look like something it is not),
- steps to reproduce, and the browser and wallet used.

Please do not open a public issue for a security report, and do not test against other people
or their wallets. Reports on a copy of the site hosted at any domain other than
`0feeswap.com` are out of scope for us — check the address bar first.

## Scope

In scope:

- `0feeswap.com` and its language pages, including the swap interface, the token picker, the
  quote panel and the approval flow.
- The behavior of the shipped JavaScript bundles under `/assets/`.

Out of scope:

- Third-party contracts the interface calls — the Uniswap V2 and PancakeSwap V2 routers, the
  LI.FI diamond, public RPC providers, WalletConnect/Reown, Cloudflare. Report those to their
  own operators. Their addresses are listed on https://0feeswap.com/security/ so any of them
  can be checked on chain.
- Tokens, pools or bridges with their own bugs, and losses caused by market movement,
  slippage, or a rug-pull token a user chose to import.
- Findings that need the user's own signing key, or a modified browser or wallet.

## What we will do

- Acknowledge a report by e-mail, ask for anything missing, and confirm whether we consider it
  in scope.
- Fix what is ours and credit the reporter if they want credit. There is no paid bounty
  program, and we will not claim one exists.
- State the fix plainly: this repository and the security page are corrected when behaviour
  changes, and an audit is not claimed until an independent one has actually been done.

## Known and stated limits

- No independent third-party audit has been commissioned for the interface. That is published
  as it is, on the security page, not hidden behind a claim.
- The interface is only as safe as what a user signs: the wallet shows the target contract and
  the data, and the addresses a legitimate route can use are listed publicly.

## Contact

- Security, legal, general — contact@0feeswap.com
- Advertising — ads@0feeswap.com
