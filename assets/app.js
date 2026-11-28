/* ==========================================================================
   0FEE — swap engine (static front end, no backend, no custody)
   Two routes:
     best   → aggregator quote (LI.FI public API, free, no key)
     direct → on-chain V2 router quote (getAmountsOut) + swap
   ========================================================================== */
(() => {
  "use strict";

  const CFG = window.DEX_CONFIG;
  const CHAINS = window.DEX_CHAINS;
  const BASE_TOKENS = window.DEX_TOKENS;

  const ZERO = "0x0000000000000000000000000000000000000000";
  const DUMMY = "0x1111111111111111111111111111111111111111";
  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------ state */
  const state = {
    tab: CFG.defaultTab || "swap",
    route: "best",
    chainFrom: CFG.defaultChainId,
    chainTo: CFG.defaultChainId,
    from: null,
    to: null,
    amountIn: "",
    slippage: CFG.defaultSlippage,
    deadline: CFG.defaultDeadlineMin,
    account: null,
    walletChain: null,
    quote: null,
    quoteSeq: 0,
    busy: false,
    custom: {},
    modal: { open: false, side: "from", chainId: CFG.defaultChainId, search: "" }
  };

  /* ------------------------------------------------------------------ utils */
  function shortAddr(a) { return a ? a.slice(0, 6) + "…" + a.slice(-4) : ""; }
  function shortTx(h) { return h ? h.slice(0, 10) + "…" + h.slice(-6) : ""; }

  function parseUnits(value, decimals) {
    const v = String(value).trim();
    if (!v || !/^\d*\.?\d*$/.test(v) || v === ".") return null;
    const [i, f = ""] = v.split(".");
    const frac = (f + "0".repeat(decimals)).slice(0, decimals);
    try { return BigInt((i || "0") + frac); } catch (e) { return null; }
  }

  function formatUnits(raw, decimals, maxFrac = 6) {
    if (raw === null || raw === undefined) return "—";
    let v;
    try { v = BigInt(raw); } catch (e) { return "—"; }
    const neg = v < 0n;
    if (neg) v = -v;
    const base = 10n ** BigInt(decimals);
    const whole = v / base;
    let frac = (v % base).toString().padStart(decimals, "0").slice(0, maxFrac).replace(/0+$/, "");
    let out;
    if (whole === 0n && frac === "") out = "0";
    else {
      const w = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      out = frac ? `${w}.${frac}` : w;
    }
    return (neg ? "-" : "") + out;
  }

  function fmtAmount(raw, decimals) {
    if (raw === null || raw === undefined) return "—";
    const full = formatUnits(raw, decimals, 8);
    const n = Number(full.replace(/,/g, ""));
    if (!isFinite(n)) return full;
    if (n !== 0 && n < 0.000001) return "<0.000001";
    if (n >= 1000) return formatUnits(raw, decimals, 2);
    return full;
  }

  function fmtUsd(v) {
    const n = Number(v);
    if (!isFinite(n) || n === 0) return "";
    if (n < 0.01) return "<$0.01";
    if (n < 1000) return "$" + n.toFixed(2);
    return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }

  function fmtDuration(sec) {
    if (!sec || !isFinite(sec)) return "—";
    if (sec < 60) return `${Math.round(sec)} sec`;
    if (sec < 3600) return `${Math.round(sec / 60)} min`;
    return `${(sec / 3600).toFixed(1)} hr`;
  }

  function toast(msg, kind = "", link) {
    const wrap = $("toasts");
    const el = document.createElement("div");
    el.className = "toast " + kind;
    el.innerHTML = `<span>${msg}${link ? ` <a href="${link}" target="_blank" rel="noopener">View</a>` : ""}</span>`;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), kind === "err" ? 9000 : 6500);
  }

  /* -------------------------------------------------------------------- RPC */
  async function rpc(chainId, method, params = []) {
    const list = CHAINS[chainId].rpc;
    let lastErr;
    for (const url of list) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
        });
        const json = await res.json();
        if (json.error) throw new Error(json.error.message || "rpc error");
        return json.result;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("rpc unavailable");
  }

  async function ethCall(chainId, to, data) {
    const out = await rpc(chainId, "eth_call", [{ to, data }, "latest"]);
    if (!out || out === "0x") throw new Error("empty call result");
    return out;
  }

  const sel = {
    balanceOf: "0x70a08231",
    allowance: "0xdd62ed3e",
    approve: "0x095ea7b3",
    decimals: "0x313ce567",
    symbol: "0x95d89b41",
    name: "0x06fdde03",
    getAmountsOut: "0xd06ca61f",
    swapExactETHForTokens: "0x7ff36ab5",
    swapExactTokensForETH: "0x18cbafe5",
    swapExactTokensForTokens: "0x38ed1739"
  };

  const pad32 = (hex) => hex.replace(/^0x/, "").padStart(64, "0");
  const encAddress = (a) => pad32(a.toLowerCase());
  const encUint = (n) => pad32(BigInt(n).toString(16));
  const encPath = (arr) => encUint(arr.length) + arr.map(encAddress).join("");

  function decUint(hex) { return BigInt(hex); }
  function decUintArray(hex) {
    const body = hex.slice(2);
    const offset = Number(BigInt("0x" + body.slice(0, 64))) * 2;
    const len = Number(BigInt("0x" + body.slice(offset, offset + 64)));
    const out = [];
    for (let i = 0; i < len; i++) {
      const s = offset + 64 + i * 64;
      out.push(BigInt("0x" + body.slice(s, s + 64)));
    }
    return out;
  }
  function decString(hex) {
    try {
      const body = hex.slice(2);
      const offset = Number(BigInt("0x" + body.slice(0, 64))) * 2;
      const len = Number(BigInt("0x" + body.slice(offset, offset + 64)));
      const data = body.slice(offset + 64, offset + 64 + len * 2);
      let str = "";
      for (let i = 0; i < data.length; i += 2) str += String.fromCharCode(parseInt(data.slice(i, i + 2), 16));
      return str;
    } catch (e) { return ""; }
  }

  /* ---------------------------------------------------------------- tokens */
  function tokensOf(chainId) {
    return (BASE_TOKENS[chainId] || []).concat(state.custom[chainId] || []);
  }
  function findToken(chainId, address) {
    const a = (address || "").toLowerCase();
    return tokensOf(chainId).find((t) => t.address.toLowerCase() === a) || null;
  }
  function nativeToken(chainId) {
    const c = CHAINS[chainId];
    return { ...c.native, native: true, tag: "native" };
  }
  function isNative(t) { return !t || t.address.toLowerCase() === ZERO; }
  function avatarLetter(t) { return (t.symbol || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"; }

  /* ---------------------------------------------------------------- wallet */
  const providers = new Map();
  let activeProvider = null;

  window.addEventListener("eip6963:announceProvider", (ev) => {
    const d = ev.detail;
    if (d && d.info && d.provider) providers.set(d.info.uuid, d);
    renderConnect();
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  if (window.ethereum && !providers.size) {
    providers.set("injected", { info: { uuid: "injected", name: "Browser wallet", icon: "" }, provider: window.ethereum });
  }

  function pickProvider() {
    if (activeProvider) return activeProvider;
    const list = [...providers.values()];
    if (!list.length) return null;
    const pref = list.find((d) => /metamask|trust|binance|okx|coinbase|rainbow/i.test(d.info.name));
    return (pref || list[0]).provider;
  }

  const attachedProviders = new WeakSet();

  function attach(p, accounts, walletChain) {
    activeProvider = p;
    state.account = accounts && accounts[0] ? accounts[0] : null;
    if (walletChain) state.walletChain = walletChain;
    if (p && !attachedProviders.has(p)) {
      attachedProviders.add(p);
      if (p.on) {
        p.on("chainChanged", (hex) => { state.walletChain = parseInt(hex, 16); renderAll(); });
        p.on("accountsChanged", (acc) => {
          state.account = acc && acc[0] ? acc[0] : null;
          state.quote = null;
          renderAll();
          refreshBalances();
        });
      }
    }
    renderAll();
    refreshBalances();
  }

  function wc() { return window.WCConnect && window.WCConnect.available() ? window.WCConnect : null; }

  async function connectInjected(p) {
    try {
      const accounts = await p.request({ method: "eth_requestAccounts" });
      const cid = await p.request({ method: "eth_chainId" });
      attach(p, accounts, parseInt(cid, 16));
      toast("Wallet connected · " + shortAddr(state.account), "ok");
    } catch (e) {
      toast(e && e.message ? e.message : "Wallet connection was rejected.", "err");
    }
  }

  async function connectQr() {
    const w = wc();
    if (!w) { toast("No wallet found in this browser.", "err"); return; }
    try {
      const res = await w.connect();
      if (!res || !res.accounts || !res.accounts.length) { toast("The wallet did not share an account.", "err"); return; }
      attach(res.provider, res.accounts, res.chainId || null);
      toast("Wallet connected · " + shortAddr(state.account), "ok");
    } catch (e) {
      toast(e && e.message ? e.message : "Wallet connection was not completed.", "err");
    }
  }

  async function connect() {
    if (state.account) { renderAll(); return; }
    const list = [...providers.values()];
    const w = wc();
    if (list.length > 1 && w) {
      w.openChooser(list.map((d) => ({ info: d.info, pick: () => { w.dismiss(); connectInjected(d.provider); } })));
      return;
    }
    const p = pickProvider();
    if (p) { connectInjected(p); return; }
    if (w) { connectQr(); return; }
    toast("No wallet found. Install a wallet extension, or open this page in a WalletConnect-compatible wallet.", "err");
  }

  async function ensureChain(chainId) {
    const p = pickProvider();
    if (!p || !state.account) return false;
    if (state.walletChain === chainId) return true;
    const hex = "0x" + chainId.toString(16);
    try {
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e) {
      const add = CHAINS[chainId].addChain;
      if (add) {
        try {
          await p.request({
            method: "wallet_addEthereumChain",
            params: [{ chainId: hex, chainName: add.chainName, nativeCurrency: add.nativeCurrency, rpcUrls: add.rpcUrls, blockExplorerUrls: add.blockExplorerUrls }]
          });
        } catch (e2) { toast("Could not switch network in your wallet.", "err"); return false; }
      } else {
        toast(`Switch your wallet to ${CHAINS[chainId].name} and try again.`, "err");
        return false;
      }
    }
    state.walletChain = chainId;
    renderAll();
    return true;
  }

  async function sendTx(tx) {
    const p = pickProvider();
    if (!p) throw new Error("Wallet not available");
    const clean = { from: state.account, to: tx.to, data: tx.data, value: tx.value ? "0x" + BigInt(tx.value).toString(16) : undefined };
    if (tx.gasLimit || tx.gas) clean.gas = "0x" + Number(tx.gasLimit || tx.gas).toString(16);
    return p.request({ method: "eth_sendTransaction", params: [clean] });
  }

  async function waitForTx(chainId, hash, tries = 40) {
    for (let i = 0; i < tries; i++) {
      try {
        const r = await rpc(chainId, "eth_getTransactionReceipt", [hash]);
        if (r) return r;
      } catch (e) { /* keep polling */ }
      await new Promise((r) => setTimeout(r, 2500));
    }
    return null;
  }

  /* -------------------------------------------------------------- balances */
  const balCache = {};
  async function balanceOf(chainId, token, owner) {
    if (!owner) return null;
    try {
      if (isNative(token)) {
        const hex = await rpc(chainId, "eth_getBalance", [owner, "latest"]);
        return BigInt(hex);
      }
      const data = sel.balanceOf + encAddress(owner);
      const out = await ethCall(chainId, token.address, data);
      return BigInt(out);
    } catch (e) { return null; }
  }

  async function refreshBalances() {
    if (!state.account) { renderPanels(); return; }
    const [fb, tb] = await Promise.all([
      balanceOf(state.chainFrom, state.from, state.account),
      balanceOf(state.chainTo, state.to, state.account)
    ]);
    balCache.from = fb;
    balCache.to = tb;
    renderPanels();
  }

  /* ---------------------------------------------------------------- quoting */
  let quoteTimer = null;
  function scheduleQuote() {
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(fetchQuote, 380);
  }

  function lifiAddress(t) { return isNative(t) ? ZERO : t.address; }

  function lifiUrl() {
    const p = new URLSearchParams({
      fromChain: String(state.chainFrom),
      toChain: String(state.chainTo),
      fromToken: lifiAddress(state.from),
      toToken: lifiAddress(state.to),
      fromAmount: state.quote.amountInRaw,
      fromAddress: state.account || DUMMY,
      slippage: String(state.slippage / 100),
      integrator: CFG.lifiIntegrator,
      allowSwitchChain: "true"
    });
    return `${CFG.lifiBase}/quote?${p.toString()}`;
  }

  async function fetchQuote() {
    const seq = ++state.quoteSeq;
    state.quote = null;
    renderQuote();
    renderAction();

    const raw = parseUnits(state.amountIn, state.from.decimals);
    if (!raw || raw === 0n) return;

    state.quote = { status: "loading", amountInRaw: raw.toString(), kind: "pending" };
    renderQuote();
    renderAction();

    try {
      if (state.route === "direct" && state.chainFrom === state.chainTo) {
        await quoteDirect(seq, raw);
      } else {
        await quoteAggregator(seq, raw);
      }
    } catch (e) {
      if (seq !== state.quoteSeq) return;
      state.quote = { status: "error", message: (e && e.message) || "Route unavailable", amountInRaw: raw.toString() };
    }
    if (seq !== state.quoteSeq) return;
    renderQuote();
    renderAction();
  }

  async function quoteAggregator(seq, raw) {
    state.quote.amountInRaw = raw.toString();
    const url = lifiUrl();
    const res = await fetch(url);
    const data = await res.json().catch(() => null);
    if (seq !== state.quoteSeq) return;

    if (!res.ok || !data || !data.estimate) {
      const msg = (data && (data.message || (data.errors && "No route found for this pair."))) || "No route found for this pair.";
      const err = new Error(msg);
      err.detail = data;
      throw err;
    }

    const est = data.estimate;
    const gasUsd = (est.gasCosts || []).reduce((s, g) => s + Number(g.amountUSD || 0), 0);
    const feeUsd = (est.feeCosts || []).reduce((s, f) => s + Number(f.amountUSD || 0), 0);
    const tools = (data.includedSteps || [])
      .map((s) => (s.toolDetails && s.toolDetails.name) || s.tool || "route")
      .filter((n) => !/integrator fee/i.test(n));
    const impact = est.priceImpact !== undefined ? Number(est.priceImpact) : (data.action && data.action.fromAmountUSD && est.toAmountUSD ? null : null);

    state.quote = {
      status: "ok",
      kind: "aggregator",
      amountInRaw: raw.toString(),
      toAmount: est.toAmount,
      toAmountMin: est.toAmountMin,
      gasUsd,
      feeUsd,
      etaSec: est.executionDuration,
      impact,
      tools,
      fromUsd: Number(est.fromAmountUSD || (data.action && data.action.fromAmountUSD) || 0),
      toUsd: Number(est.toAmountUSD || (data.action && data.action.toAmountUSD) || 0),
      tx: data.transactionRequest,
      approvalAddress: est.approvalAddress,
      cross: state.chainFrom !== state.chainTo,
      raw: data
    };
  }

  function buildPath(chainId, fromT, toT) {
    const w = CHAINS[chainId].wrapped;
    const a = isNative(fromT) ? w : fromT.address;
    const b = isNative(toT) ? w : toT.address;
    return [a, b];
  }

  async function quoteDirect(seq, raw) {
    const chainId = state.chainFrom;
    const router = CHAINS[chainId].v2.router;
    const path = buildPath(chainId, state.from, state.to);
    const data = sel.getAmountsOut + encUint(raw) + encUint(64) + encPath(path);

    let amounts;
    try {
      amounts = decUintArray(await ethCall(chainId, router, data));
    } catch (e) {
      // token → token may need a WETH hop
      const mid = [path[0], CHAINS[chainId].wrapped, path[1]];
      const d2 = sel.getAmountsOut + encUint(raw) + encUint(64) + encPath(mid);
      amounts = decUintArray(await ethCall(chainId, router, d2));
      path.splice(0, path.length, ...mid);
    }
    if (seq !== state.quoteSeq) return;
    if (!amounts || amounts.length < 2) throw new Error("No pool for this pair on this chain.");

    // spot quote with a tiny amount gives an approximate price impact
    let impact = null;
    try {
      const tiny = raw / 10000n > 0n ? raw / 10000n : 1n;
      const spotData = sel.getAmountsOut + encUint(tiny) + encUint(64) + encPath(path);
      const spot = decUintArray(await ethCall(chainId, router, spotData));
      if (spot && spot[1] > 0n && amounts[1] !== undefined) {
        const spotRate = Number(spot[1]) / Number(tiny);
        const execRate = Number(amounts[1]) / Number(raw);
        if (spotRate > 0) impact = Math.max(0, 1 - execRate / spotRate);
      }
    } catch (e) { /* impact is optional */ }

    const slip = state.slippage / 100;
    const minOut = amounts[amounts.length - 1] - (amounts[amounts.length - 1] * BigInt(Math.round(slip * 10000))) / 10000n;

    state.quote = {
      status: "ok",
      kind: "direct",
      amountInRaw: raw.toString(),
      path,
      toAmount: amounts[amounts.length - 1].toString(),
      toAmountMin: minOut.toString(),
      gasUsd: null,
      feeUsd: 0,
      etaSec: 15,
      impact,
      tools: [CHAINS[chainId].v2.name],
      cross: false
    };
  }

  /* -------------------------------------------------------------- execution */
  async function approveIfNeeded(chainId, token, spender, amount) {
    if (isNative(token)) return true;
    const data = sel.allowance + encAddress(state.account) + encAddress(spender);
    let allowance = 0n;
    try { allowance = BigInt(await ethCall(chainId, token.address, data)); } catch (e) { allowance = 0n; }
    if (allowance >= amount) return true;
    toast(`Approve ${token.symbol} in your wallet to continue.`);
    const tx = { to: token.address, data: sel.approve + encAddress(spender) + encUint(amount) };
    const hash = await sendTx(tx);
    const rc = await waitForTx(chainId, hash);
    if (!rc || rc.status === "0x0") throw new Error("Approval did not confirm. Try again.");
    toast("Approval confirmed.", "ok", explorerTx(chainId, hash));
    return true;
  }

  const explorerTx = (chainId, hash) => `${CHAINS[chainId].explorer}/tx/${hash}`;

  function deadlineTs() { return Math.floor(Date.now() / 1000) + state.deadline * 60; }

  async function execute() {
    if (!state.account) return connect();
    if (!state.quote || state.quote.status !== "ok") return;
    if (state.busy) return;

    const q = state.quote;
    const chainId = state.chainFrom;
    state.busy = true;
    renderAction();

    try {
      const ok = await ensureChain(chainId);
      if (!ok) throw new Error(`Switch your wallet to ${CHAINS[chainId].name}.`);

      let hash;
      if (q.kind === "aggregator") {
        const amountIn = BigInt(q.amountInRaw);
        if (!isNative(state.from) && q.approvalAddress) {
          await approveIfNeeded(chainId, state.from, q.approvalAddress, amountIn);
        }
        if (!q.tx || !q.tx.to) throw new Error("Quote expired. Refresh the amount and try again.");
        hash = await sendTx(q.tx);
      } else {
        const router = CHAINS[chainId].v2.router;
        const amountIn = BigInt(q.amountInRaw);
        const minOut = BigInt(q.toAmountMin);
        const path = q.path;
        const to = state.account;
        const dl = deadlineTs();
        let data;
        let value;

        if (isNative(state.from)) {
          data = sel.swapExactETHForTokens + encUint(minOut) + encUint(128) + encAddress(to) + encUint(dl) + encPath(path);
          value = "0x" + amountIn.toString(16);
        } else {
          await approveIfNeeded(chainId, state.from, router, amountIn);
          const head = encUint(amountIn) + encUint(minOut) + encUint(160) + encAddress(to) + encUint(dl);
          data = (isNative(state.to) ? sel.swapExactTokensForETH : sel.swapExactTokensForTokens) + head + encPath(path);
        }
        hash = await sendTx({ to: router, data, value });
      }

      toast("Transaction sent. Waiting for confirmation…");
      const rc = await waitForTx(chainId, hash);
      if (rc && rc.status === "0x0") {
        toast("Transaction reverted on chain. Check slippage and try again.", "err", explorerTx(chainId, hash));
      } else if (rc) {
        toast("Swap confirmed ✓", "ok", explorerTx(chainId, hash));
        state.amountIn = "";
        $("amountIn").value = "";
        state.quote = null;
        refreshBalances();
      } else {
        toast("Still pending — check your wallet for the status.", "", explorerTx(chainId, hash));
      }
    } catch (e) {
      const msg = e && e.message ? e.message : "Transaction failed";
      toast(msg.length > 160 ? msg.slice(0, 157) + "…" : msg, "err");
    } finally {
      state.busy = false;
      renderAll();
    }
  }

  /* ----------------------------------------------------------------- render */
  function chainDot(chainId) {
    const c = CHAINS[chainId];
    return `<span class="chain-dot" style="background:${c.color};box-shadow:0 0 0 3px ${c.color}22"></span>`;
  }

  function renderConnect() {
    const btn = $("connectBtn");
    if (!btn) return;
    btn.textContent = state.account ? shortAddr(state.account) : "Connect wallet";
  }

  function renderHeaderChain() {
    const c = CHAINS[state.chainFrom];
    $("chainPillName").textContent = c.name;
    $("chainPillDot").style.background = c.color;
    $("chainPillDot").style.boxShadow = `0 0 0 3px ${c.color}22`;
  }

  function renderPanels() {
    const f = state.from, t = state.to;
    $("fromAvatar").textContent = avatarLetter(f);
    $("fromSymbol").textContent = f.symbol;
    $("toAvatar").textContent = avatarLetter(t);
    $("toSymbol").textContent = t.symbol;

    document.querySelectorAll('[data-chain-dot="from"]').forEach((el) => {
      el.style.background = CHAINS[state.chainFrom].color;
      el.style.boxShadow = `0 0 0 3px ${CHAINS[state.chainFrom].color}22`;
    });
    document.querySelectorAll('[data-chain-dot="to"]').forEach((el) => {
      el.style.background = CHAINS[state.chainTo].color;
      el.style.boxShadow = `0 0 0 3px ${CHAINS[state.chainTo].color}22`;
    });

    $("fromBal").textContent = state.account
      ? (balCache.from !== undefined && balCache.from !== null
        ? `${fmtAmount(balCache.from, f.decimals)} ${f.symbol}`
        : f.symbol)
      : "Connect wallet";
    $("toBal").textContent = state.account
      ? (balCache.to !== undefined && balCache.to !== null
        ? `${fmtAmount(balCache.to, t.decimals)} ${t.symbol}`
        : t.symbol)
      : "";

    $("fromFiat").textContent = state.quote && state.quote.status === "ok" && state.quote.fromUsd
      ? "≈ " + fmtUsd(state.quote.fromUsd)
      : "";
    $("toFiat").textContent = state.quote && state.quote.status === "ok" && state.quote.toUsd
      ? "≈ " + fmtUsd(state.quote.toUsd)
      : "";

    $("routeRow").hidden = state.tab === "cross";
  }

  function renderQuote() {
    const q = state.quote;
    const details = $("details");
    const out = $("amountOut");

    if (!q || q.status !== "ok") {
      details.hidden = true;
      out.value = "";
      return;
    }

    details.hidden = false;
    out.value = fmtAmount(q.toAmount, state.to.decimals);
    fitAmount(out);
    fitAmount($("amountIn"));

    const inDec = state.from.decimals, outDec = state.to.decimals;
    const rate = Number(q.toAmount) / 10 ** outDec / (Number(q.amountInRaw) / 10 ** inDec);
    $("dRate").textContent = isFinite(rate)
      ? `1 ${state.from.symbol} = ${fmtNum(rate)} ${state.to.symbol}`
      : "—";

    const imp = q.impact;
    const showImpact = imp !== null && imp !== undefined;
    $("dImpact").parentElement.hidden = !showImpact;
    $("dImpact").textContent = showImpact ? (imp * 100).toFixed(2) + "%" : "—";
    $("dImpact").className = showImpact ? (imp > 0.05 ? "neg" : "pos") : "";

    $("dMin").textContent = `${fmtAmount(q.toAmountMin, outDec)} ${state.to.symbol}`;

    const routeText = (q.tools && q.tools.length)
      ? q.tools.join(" → ")
      : (q.kind === "aggregator" ? "Aggregated route" : CHAINS[state.chainFrom].v2.name);
    $("dRoute").textContent = routeText;

    $("dEtaRow").hidden = !(state.tab === "cross" || q.cross);
    $("dEta").textContent = fmtDuration(q.etaSec);

    const gasParts = [];
    if (q.gasUsd) gasParts.push(fmtUsd(q.gasUsd));
    if (q.feeUsd) gasParts.push(`+ ${fmtUsd(q.feeUsd)} pool/bridge`);
    $("dGas").textContent = gasParts.length ? gasParts.join(" ") : (q.kind === "direct" ? "network fee only" : "included in quote");

    $("dFee").textContent = `${(CFG.platformFeeBps / 100).toFixed(2).replace(/\.00$/, "")}% (Free)`;
  }

  // shrink a long figure until it fits its panel instead of clipping it
  function fitAmount(el) {
    const base = window.innerWidth <= 720 ? 27 : 32;
    el.style.fontSize = "";
    let size = base;
    el.style.fontSize = size + "px";
    while (size > 15 && el.scrollWidth > el.clientWidth) {
      size -= 1;
      el.style.fontSize = size + "px";
    }
  }

  function fmtNum(n) {
    if (!isFinite(n)) return "—";
    if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
    return n.toLocaleString("en-US", { maximumFractionDigits: 8 });
  }

  function renderAction() {
    const btn = $("actionBtn");
    const q = state.quote;
    const cross = state.tab === "cross";
    btn.disabled = false;

    if (!state.amountIn || !parseUnits(state.amountIn, state.from.decimals)) {
      btn.textContent = "Enter an amount";
      btn.disabled = true;
      return;
    }
    if (!state.account) { btn.textContent = "Connect wallet"; return; }
    if (q && q.status === "loading") { btn.textContent = "Finding the best route…"; btn.disabled = true; return; }
    if (q && q.status === "error") {
      btn.textContent = state.route === "best" ? "Route unavailable · try Direct pool" : "No pool for this pair";
      btn.disabled = false;
      return;
    }
    if (!q || q.status !== "ok") { btn.textContent = "Quote unavailable"; btn.disabled = true; return; }

    if (balCache.from !== undefined && balCache.from !== null) {
      const need = BigInt(q.amountInRaw);
      const gasRoom = isNative(state.from) ? (10n ** BigInt(state.from.decimals)) / 500n : 0n; // ~0.2% kept for gas
      if (balCache.from < need + gasRoom) { btn.textContent = `Insufficient ${state.from.symbol}`; btn.disabled = true; return; }
    }

    if (state.walletChain && state.walletChain !== state.chainFrom) {
      btn.textContent = `Switch to ${CHAINS[state.chainFrom].name}`;
      return;
    }

    if (state.busy) { btn.textContent = "Confirm in wallet…"; btn.disabled = true; return; }
    btn.textContent = cross ? "Bridge & swap" : `Swap ${state.from.symbol} for ${state.to.symbol}`;
  }

  function renderAll() {
    renderConnect();
    renderHeaderChain();
    renderPanels();
    renderQuote();
    renderAction();
  }

  /* ------------------------------------------------------------------ modal */
  function openTokenModal(side) {
    state.modal.open = true;
    state.modal.side = side;
    state.modal.chainId = side === "from" ? state.chainFrom : state.chainTo;
    state.modal.search = "";
    $("tokenModal").hidden = false;
    $("tokenSearch").value = "";
    $("importInput").value = "";
    $("modalTitle").textContent = side === "from" ? "Select a token to pay" : "Select a token to receive";
    renderModal();
    setTimeout(() => $("tokenSearch").focus(), 40);
  }

  function closeTokenModal() {
    state.modal.open = false;
    $("tokenModal").hidden = true;
  }

  function renderModal() {
    const cid = state.modal.chainId;
    const row = $("modalChainRow");
    row.innerHTML = Object.values(CHAINS)
      .map((c) => `<button class="mchain ${c.id === cid ? "is-active" : ""}" data-mchain="${c.id}" type="button">
        <span class="chain-dot" style="background:${c.color};box-shadow:0 0 0 3px ${c.color}22"></span>${c.name}</button>`)
      .join("");

    const q = state.modal.search.trim().toLowerCase();
    const list = tokensOf(cid).filter((t) =>
      !q || t.symbol.toLowerCase().includes(q) || (t.name || "").toLowerCase().includes(q) || t.address.toLowerCase() === "0x" + q.replace(/^0x/, "")
    );
    const el = $("tokenList");
    if (!list.length) {
      el.innerHTML = `<div class="empty">No token matches that search. Paste the contract address below to import it.</div>`;
      return;
    }
    el.innerHTML = list.map((t) => `
      <button class="trow" data-pick="${t.address}" type="button">
        <span class="t-avatar">${avatarLetter(t)}</span>
        <span class="t-meta">
          <span>${t.symbol} ${t.tag === "community" ? '<span class="tag">listed</span>' : ""}</span>
          <span class="t-name">${t.name || t.symbol}</span>
        </span>
        <span class="t-bal">${t.native ? "gas token" : shortAddr(t.address)}</span>
      </button>`).join("");
  }

  async function importToken() {
    const cid = state.modal.chainId;
    const addr = $("importInput").value.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) { $("importHint").textContent = "That does not look like a contract address (0x + 40 hex characters)."; return; }
    const existing = findToken(cid, addr);
    if (existing) { pickToken(existing); return; }

    $("importHint").textContent = "Reading token details from chain…";
    try {
      const [decHex, symHex, nameHex] = await Promise.all([
        ethCall(cid, addr, sel.decimals),
        ethCall(cid, addr, sel.symbol).catch(() => "0x"),
        ethCall(cid, addr, sel.name).catch(() => "0x")
      ]);
      const decimals = Number(BigInt(decHex));
      const symbol = decString(symHex) || "TOKEN";
      const name = decString(nameHex) || symbol;
      if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error("bad decimals");
      const token = { symbol, name, address: addr, decimals, imported: true };
      (state.custom[cid] = state.custom[cid] || []).push(token);
      $("importHint").textContent = `${symbol} imported. Verify the address with the project before trading.`;
      pickToken(token);
    } catch (e) {
      $("importHint").textContent = "Could not read an ERC-20 token at that address on this chain.";
    }
  }

  function pickToken(token) {
    if (state.modal.side === "from") {
      if (state.chainTo === state.chainFrom && state.to && token.address.toLowerCase() === state.to.address.toLowerCase()) {
        state.to = state.from;
      }
      state.from = token;
      state.chainFrom = state.modal.chainId;
    } else {
      if (state.chainTo === state.chainFrom && state.from && token.address.toLowerCase() === state.from.address.toLowerCase()) {
        state.from = state.to;
      }
      state.to = token;
      state.chainTo = state.modal.chainId;
    }
    if (state.tab !== "cross") { state.chainTo = state.chainFrom; }
    closeTokenModal();
    balCache.from = undefined; balCache.to = undefined;
    refreshBalances();
    scheduleQuote();
    renderAll();
  }

  function chainPicker(role) {
    // rotate through the supported chains — a full picker opens on click of the chain dot
    const ids = Object.keys(CHAINS).map(Number);
    const cur = role === "from" ? state.chainFrom : state.chainTo;
    const next = ids[(ids.indexOf(cur) + 1) % ids.length];
    if (role === "from") {
      state.chainFrom = next;
      if (state.tab !== "cross") state.chainTo = next;
      if (!findToken(next, state.from.address)) state.from = nativeToken(next);
      if (!findToken(state.chainTo, state.to.address)) state.to = tokensOf(state.chainTo)[1] || nativeToken(state.chainTo);
    } else {
      state.chainTo = next;
      if (!findToken(next, state.to.address)) state.to = nativeToken(next);
    }
    balCache.from = undefined; balCache.to = undefined;
    refreshBalances();
    scheduleQuote();
    renderAll();
  }

  /* ------------------------------------------------------------------ events */
  function bind() {
    document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
      state.tab = b.dataset.tab;
      document.querySelectorAll(".tab").forEach((x) => {
        const on = x === b;
        x.classList.toggle("is-active", on);
        x.setAttribute("aria-selected", on ? "true" : "false");
      });
      if (state.tab !== "cross") { state.chainTo = state.chainFrom; }
      state.quote = null;
      renderAll();
      scheduleQuote();
    }));

    document.querySelectorAll("[data-route]").forEach((b) => b.addEventListener("click", () => {
      state.route = b.dataset.route;
      document.querySelectorAll("[data-route]").forEach((x) => x.classList.toggle("is-active", x === b));
      state.quote = null;
      renderAll();
      scheduleQuote();
    }));

    const amt = $("amountIn");
    amt.addEventListener("input", () => {
      state.amountIn = amt.value.replace(/,/g, "");
      fitAmount(amt);
      scheduleQuote();
      renderAction();
    });

    $("maxBtn").addEventListener("click", async () => {
      if (!state.account) return connect();
      const bal = balCache.from !== undefined && balCache.from !== null ? balCache.from : await balanceOf(state.chainFrom, state.from, state.account);
      if (bal === null) return toast("Could not read the balance on this chain.", "err");
      const room = isNative(state.from) ? (bal * 2n) / 1000n : 0n;
      const usable = bal > room ? bal - room : 0n;
      state.amountIn = formatUnits(usable, state.from.decimals, state.from.decimals).replace(/,/g, "");
      amt.value = state.amountIn;
      scheduleQuote();
      renderAction();
    });

    $("flipBtn").addEventListener("click", () => {
      const f = state.from;
      state.from = state.to;
      state.to = f;
      balCache.from = undefined; balCache.to = undefined;
      refreshBalances();
      scheduleQuote();
      renderAll();
    });

    $("fromTokenBtn").addEventListener("click", () => openTokenModal("from"));
    $("toTokenBtn").addEventListener("click", () => openTokenModal("to"));
    document.querySelectorAll(".chain-select").forEach((b) => b.addEventListener("click", () => chainPicker(b.dataset.role)));
    $("connectBtn").addEventListener("click", connect);

    $("actionBtn").addEventListener("click", () => {
      const q = state.quote;
      if (q && q.status === "error") {
        state.route = state.route === "best" ? "direct" : "best";
        document.querySelectorAll("[data-route]").forEach((x) => x.classList.toggle("is-active", x.dataset.route === state.route));
        state.quote = null;
        renderAll();
        scheduleQuote();
        return;
      }
      if (!state.account) return connect();
      if (state.walletChain && state.walletChain !== state.chainFrom) return ensureChain(state.chainFrom);
      execute();
    });

    // modal
    $("tokenModal").addEventListener("click", (ev) => {
      if (ev.target.dataset && ev.target.dataset.close) closeTokenModal();
    });
    $("tokenSearch").addEventListener("input", (ev) => {
      state.modal.search = ev.target.value;
      renderModal();
    });
    $("importBtn").addEventListener("click", importToken);
    $("importInput").addEventListener("keydown", (ev) => { if (ev.key === "Enter") importToken(); });
    $("modalChainRow").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-mchain]");
      if (!b) return;
      state.modal.chainId = Number(b.dataset.mchain);
      renderModal();
    });
    $("tokenList").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-pick]");
      if (!b) return;
      const t = findToken(state.modal.chainId, b.dataset.pick);
      if (t) pickToken(t);
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      closeTokenModal();
      $("settings").hidden = true;
    });

    // settings
    $("settingsBtn").addEventListener("click", () => { $("settings").hidden = !$("settings").hidden; });
    $("closeSettings").addEventListener("click", () => { $("settings").hidden = true; });
    $("slipInput").addEventListener("input", (ev) => {
      const v = Number(ev.target.value);
      if (isFinite(v) && v > 0 && v <= 50) { state.slippage = v; scheduleQuote(); }
    });
    document.querySelectorAll("[data-slip]").forEach((b) => b.addEventListener("click", () => {
      state.slippage = Number(b.dataset.slip);
      $("slipInput").value = String(state.slippage);
      scheduleQuote();
    }));
    $("deadlineInput").addEventListener("input", (ev) => {
      const v = Number(ev.target.value);
      if (isFinite(v) && v >= 1 && v <= 240) state.deadline = v;
    });

    // header chain pill → switch the active network
    $("chainPill").addEventListener("click", () => chainPicker("from"));
  }

  /* -------------------------------------------------------------------- init */
  function init() {
    const pair = CFG.defaultPair || {};
    const list = tokensOf(state.chainFrom);
    state.from = list.find((t) => t.symbol.toUpperCase() === String(pair.from || "").toUpperCase())
      || nativeToken(state.chainFrom);
    state.to = list.find((t) => t.symbol.toUpperCase() === String(pair.to || "").toUpperCase())
      || list.find((t) => !isNative(t) && t.tag !== "stable")
      || nativeToken(state.chainFrom);
    if (state.to.address === state.from.address) {
      state.to = list.find((t) => t.address.toLowerCase() !== state.from.address.toLowerCase()) || nativeToken(state.chainFrom);
    }

    const cta = $("sponsorCta");
    if (cta && CFG.sponsorSlot && CFG.sponsorSlot.href) {
      cta.href = CFG.sponsorSlot.href;
      cta.textContent = CFG.sponsorSlot.cta || cta.textContent;
    }

    bind();
    renderAll();

    // WalletConnect: re-use a saved session, and clear state if the wallet ends it
    const w = wc();
    if (w) {
      w.on("disconnect", () => { state.account = null; state.walletChain = null; state.quote = null; renderAll(); });
      w.restore().then((res) => {
        if (res && res.accounts && res.accounts.length) attach(res.provider, res.accounts, res.chainId || null);
      });
    }

    const eager = pickProvider();
    if (eager && window.ethereum && window.ethereum.selectedAddress) connectInjected(eager);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
