/* ==========================================================================
   0FEE — global multi-chain DEX · brand & runtime configuration
   Everything a rebrand touches lives in this file.
   ========================================================================== */
window.DEX_CONFIG = {
  /* Brand ---------------------------------------------------------------- */
  brand: "0FEE",
  brandFull: "0FEE Swap",
  domain: "0feeswap.com",
  siteUrl: "https://0feeswap.com",
  tagline: "0% platform fee. Multi-chain swaps. Sponsored, never skimmed.",
  shortDescription:
    "Ad-supported multi-chain DEX. Swap BNB, ETH, USDC and any token across six chains with a 0% platform fee.",

  /* Revenue model -------------------------------------------------------- */
  platformFeeBps: 0,                     // 0 = 0.00% — we never take a cut of a trade
  feeLabel: "0% (Free)",
  sponsorSlot: {
    label: "Sponsored",
    title: "Featured Token slot",
    body: "Reach traders on a 0% fee DEX. One clean placement, no pop-ups, no wallet data.",
    cta: "Advertise here",
    href: "mailto:ads@0feeswap.com?subject=Featured%20Token%20slot"
  },

  /* Contact -------------------------------------------------------------- */
  contactEmail: "ads@0feeswap.com",
  socials: {
    x: "",            // fill when the account exists
    telegram: ""
  },

  /* Routing -------------------------------------------------------------- */
  lifiBase: "https://li.quest/v1",
  lifiIntegrator: "0fee",               // free integrator tag, no fee attached
  lifiMaxSlippage: 0.5,                 // default %, user adjustable
  maxHops: 3,

  /* Wallets -------------------------------------------------------------- */
  walletConnectProjectId: "23782e05ea09953d2a5c2ae639615088", // Reown project id — enables the QR / mobile-wallet connection

  /* Defaults ------------------------------------------------------------- */
  defaultChainId: 56,
  defaultTab: "swap",
  defaultPair: { from: "BNB", to: "USDT" },    // landing pair (neutral, no house token)
  defaultSlippage: 0.5,                 // %
  defaultDeadlineMin: 20,
  gasLimitBuffer: 1.25
};
