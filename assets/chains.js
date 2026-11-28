/* ==========================================================================
   0FEE — chain, token and contract registry
   Every address below was checked on chain (router code + factory() call)
   ========================================================================== */
window.DEX_CHAINS = {
  1: {
    id: 1,
    key: "ethereum",
    name: "Ethereum",
    short: "ETH",
    color: "#627EEA",
    native: { symbol: "ETH", name: "Ether", decimals: 18, address: "0x0000000000000000000000000000000000000000" },
    wrapped: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    rpc: ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com", "https://cloudflare-eth.com"],
    explorer: "https://etherscan.io",
    v2: {
      name: "Uniswap V2",
      router: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D",
      factory: "0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f"
    },
    addChain: null
  },
  56: {
    id: 56,
    key: "bsc",
    name: "BNB Chain",
    short: "BNB",
    color: "#F3BA2F",
    native: { symbol: "BNB", name: "BNB", decimals: 18, address: "0x0000000000000000000000000000000000000000" },
    wrapped: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    rpc: ["https://bsc-dataseed.binance.org", "https://bsc-dataseed1.bnbchain.org", "https://bsc-dataseed2.bnbchain.org", "https://bsc.blockrazor.xyz", "https://bsc-rpc.publicnode.com"],
    explorer: "https://bscscan.com",
    v2: {
      name: "PancakeSwap V2",
      router: "0x10ED43C718714eb63d5aA57B78B54704E256024E",
      factory: "0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73"
    },
    addChain: null
  },
  8453: {
    id: 8453,
    key: "base",
    name: "Base",
    short: "BASE",
    color: "#0052FF",
    native: { symbol: "ETH", name: "Ether", decimals: 18, address: "0x0000000000000000000000000000000000000000" },
    wrapped: "0x4200000000000000000000000000000000000006",
    rpc: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"],
    explorer: "https://basescan.org",
    v2: {
      name: "Uniswap V2",
      router: "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24",
      factory: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6"
    },
    addChain: {
      chainName: "Base",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: ["https://mainnet.base.org"],
      blockExplorerUrls: ["https://basescan.org"]
    }
  },
  42161: {
    id: 42161,
    key: "arbitrum",
    name: "Arbitrum One",
    short: "ARB",
    color: "#28A0F0",
    native: { symbol: "ETH", name: "Ether", decimals: 18, address: "0x0000000000000000000000000000000000000000" },
    wrapped: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    rpc: ["https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc"],
    explorer: "https://arbiscan.io",
    v2: {
      name: "Uniswap V2",
      router: "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24",
      factory: "0xf1D7CC64Fb4452F05c498126312eBE29f30Fbcf9"
    },
    addChain: {
      chainName: "Arbitrum One",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: ["https://arb1.arbitrum.io/rpc"],
      blockExplorerUrls: ["https://arbiscan.io"]
    }
  },
  137: {
    id: 137,
    key: "polygon",
    name: "Polygon",
    short: "POL",
    color: "#8247E5",
    native: { symbol: "POL", name: "Polygon", decimals: 18, address: "0x0000000000000000000000000000000000000000" },
    wrapped: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
    rpc: ["https://polygon-bor-rpc.publicnode.com", "https://polygon-rpc.com"],
    explorer: "https://polygonscan.com",
    v2: {
      name: "Uniswap V2",
      router: "0xedf6066a2b290C185783862C7F4776A2C8077AD1",
      factory: "0x9e5A52f57b3038F1B8EeE45F28b3C1967e22799C"
    },
    addChain: {
      chainName: "Polygon Mainnet",
      nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
      rpcUrls: ["https://polygon-rpc.com"],
      blockExplorerUrls: ["https://polygonscan.com"]
    }
  },
  10: {
    id: 10,
    key: "optimism",
    name: "Optimism",
    short: "OP",
    color: "#FF0420",
    native: { symbol: "ETH", name: "Ether", decimals: 18, address: "0x0000000000000000000000000000000000000000" },
    wrapped: "0x4200000000000000000000000000000000000006",
    rpc: ["https://optimism-rpc.publicnode.com", "https://mainnet.optimism.io"],
    explorer: "https://optimistic.etherscan.io",
    v2: {
      name: "Uniswap V2",
      router: "0x4A7b5Da61326A6379179b40d00F57E5bbDC962c2",
      factory: "0x0c3c1c532F1e39EdF36BE9Fe0bE1410313E074Bf"
    },
    addChain: {
      chainName: "OP Mainnet",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: ["https://mainnet.optimism.io"],
      blockExplorerUrls: ["https://optimistic.etherscan.io"]
    }
  }
};

/* Default token lists (curated majors + community listings) --------------- */
window.DEX_TOKENS = {
  1: [
    { symbol: "ETH", name: "Ether", address: "0x0000000000000000000000000000000000000000", decimals: 18, native: true, tag: "native" },
    { symbol: "WETH", name: "Wrapped Ether", address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18 },
    { symbol: "USDT", name: "Tether USD", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6, tag: "stable" },
    { symbol: "USDC", name: "USD Coin", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6, tag: "stable" },
    { symbol: "DAI", name: "Dai Stablecoin", address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18, tag: "stable" },
    { symbol: "WBTC", name: "Wrapped BTC", address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", decimals: 8 },
    { symbol: "LINK", name: "Chainlink", address: "0x514910771AF9Ca656af840dff83E8264EcF986CA", decimals: 18 }
  ],
  56: [
    { symbol: "BNB", name: "BNB", address: "0x0000000000000000000000000000000000000000", decimals: 18, native: true, tag: "native" },
    { symbol: "WBNB", name: "Wrapped BNB", address: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", decimals: 18 },
    { symbol: "USDT", name: "Tether USD", address: "0x55d398326f99059fF775485246999027B3197955", decimals: 18, tag: "stable" },
    { symbol: "USDC", name: "USD Coin", address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18, tag: "stable" },
    { symbol: "FDUSD", name: "First Digital USD", address: "0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409", decimals: 18, tag: "stable" },
    { symbol: "CAKE", name: "PancakeSwap", address: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82", decimals: 18 }
  ],
  8453: [
    { symbol: "ETH", name: "Ether", address: "0x0000000000000000000000000000000000000000", decimals: 18, native: true, tag: "native" },
    { symbol: "WETH", name: "Wrapped Ether", address: "0x4200000000000000000000000000000000000006", decimals: 18 },
    { symbol: "USDC", name: "USD Coin", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6, tag: "stable" },
    { symbol: "USDBC", name: "Bridged USDC", address: "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA", decimals: 6, tag: "stable" },
    { symbol: "DAI", name: "Dai Stablecoin", address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", decimals: 18, tag: "stable" },
    { symbol: "CBBTC", name: "Coinbase Wrapped BTC", address: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", decimals: 8 }
  ],
  42161: [
    { symbol: "ETH", name: "Ether", address: "0x0000000000000000000000000000000000000000", decimals: 18, native: true, tag: "native" },
    { symbol: "WETH", name: "Wrapped Ether", address: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", decimals: 18 },
    { symbol: "USDT0", name: "Tether USD (USDT0)", address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6, tag: "stable" },
    { symbol: "USDC", name: "USD Coin", address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6, tag: "stable" },
    { symbol: "ARB", name: "Arbitrum", address: "0x912CE59144191C1204E64559FE8253a0e49E6548", decimals: 18 },
    { symbol: "DAI", name: "Dai Stablecoin", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18, tag: "stable" }
  ],
  137: [
    { symbol: "POL", name: "Polygon", address: "0x0000000000000000000000000000000000000000", decimals: 18, native: true, tag: "native" },
    { symbol: "WPOL", name: "Wrapped POL", address: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270", decimals: 18 },
    { symbol: "USDT0", name: "Tether USD (USDT0)", address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6, tag: "stable" },
    { symbol: "USDC", name: "USD Coin", address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6, tag: "stable" },
    { symbol: "WETH", name: "Wrapped Ether", address: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", decimals: 18 },
    { symbol: "DAI", name: "Dai Stablecoin", address: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063", decimals: 18, tag: "stable" }
  ],
  10: [
    { symbol: "ETH", name: "Ether", address: "0x0000000000000000000000000000000000000000", decimals: 18, native: true, tag: "native" },
    { symbol: "WETH", name: "Wrapped Ether", address: "0x4200000000000000000000000000000000000006", decimals: 18 },
    { symbol: "USDC", name: "USD Coin", address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6, tag: "stable" },
    { symbol: "USDT", name: "Tether USD", address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6, tag: "stable" },
    { symbol: "OP", name: "Optimism", address: "0x4200000000000000000000000000000000000042", decimals: 18 },
    { symbol: "DAI", name: "Dai Stablecoin", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18, tag: "stable" }
  ]
};

/* Minimal ABIs ------------------------------------------------------------ */
window.DEX_ABI = {
  erc20: [
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)",
    "function decimals() view returns (uint8)",
    "function symbol() view returns (string)",
    "function name() view returns (string)"
  ],
  v2router: [
    "function getAmountsOut(uint256,address[]) view returns (uint256[])",
    "function swapExactETHForTokens(uint256,address[],address,uint256) payable returns (uint256[])",
    "function swapExactTokensForETH(uint256,uint256,address[],address,uint256) returns (uint256[])",
    "function swapExactTokensForTokens(uint256,uint256,address[],address,uint256) returns (uint256[])"
  ],
  v2factory: ["function getPair(address,address) view returns (address)"]
};
