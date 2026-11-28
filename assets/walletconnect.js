/* ==========================================================================
   0FEE — WalletConnect (Reown) wallet connection
   Adds a QR / mobile-deep-link path so any WalletConnect-compatible wallet
   (TokenPocket, MetaMask, Trust, Rainbow, Coinbase Wallet and others) can
   connect from a normal browser with no extension installed.

   The SDK is vendored at assets/vendor/wc-provider.mjs and only fetched the
   first time a connection is requested, so the landing page stays light.
   ========================================================================== */
window.WCConnect = (function () {
  "use strict";

  var CFG = window.DEX_CONFIG || {};
  var CHAINS = window.DEX_CHAINS || {};
  var LIB_URL = "assets/vendor/wc-provider.mjs";
  var LS_KEY = "0fee.walletconnect";

  var modPromise = null;
  var provider = null;
  var pending = null;
  var uri = "";
  var closeTimer = null;
  var hooks = { accounts: null, chain: null, disconnect: null, status: null };

  /* Wallet apps that accept a pairing link with ?uri= — the same shape the
     Reown modal uses for each wallet's mobile link. */
  var WALLETS = [
    { id: "metamask", name: "MetaMask", link: function (u) { return "https://metamask.app.link/wc?uri=" + encodeURIComponent(u); } },
    { id: "tokenpocket", name: "TokenPocket", link: function (u) { return "tpoutside://wc?uri=" + encodeURIComponent(u); } },
    { id: "trust", name: "Trust Wallet", link: function (u) { return "https://link.trustwallet.com/wc?uri=" + encodeURIComponent(u); } },
    { id: "rainbow", name: "Rainbow", link: function (u) { return "https://rnbwapp.com/wc?uri=" + encodeURIComponent(u); } },
    { id: "coinbase", name: "Coinbase Wallet", link: function (u) { return "https://go.cb-w.com/wc?uri=" + encodeURIComponent(u); } }
  ];

  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------------- project id */
  function projectId() {
    return String(CFG.walletConnectProjectId || "").trim();
  }
  function available() {
    return /^[0-9a-f]{16,64}$/i.test(projectId());
  }

  function rpcMap() {
    var map = {};
    Object.keys(CHAINS).forEach(function (k) {
      var chain = CHAINS[k];
      if (chain && chain.rpc && chain.rpc.length) map[Number(k)] = chain.rpc[0];
    });
    return map;
  }

  function iconUrl() {
    return location.origin + "/assets/og.png";
  }

  /* ------------------------------------------------------------------- sdk */
  function loadLib() {
    if (window.WalletConnectEthereumProvider) return Promise.resolve(window.WalletConnectEthereumProvider);
    if (!modPromise) {
      var url = new URL(LIB_URL, document.baseURI).href;
      modPromise = import(url)
        .then(function (mod) {
          window.WalletConnectEthereumProvider = (mod && (mod.EthereumProvider || mod.default)) || null;
          if (!window.WalletConnectEthereumProvider) throw new Error("Wallet library missing");
          return window.WalletConnectEthereumProvider;
        })
        .catch(function () {
          modPromise = null;
          throw new Error("The wallet connection library could not be loaded.");
        });
    }
    return modPromise;
  }

  function chainOf(p) {
    var cid = p && p.chainId ? Number(p.chainId) : null;
    if (cid) return cid;
    var stored = (p && p.session && p.session.namespaces && p.session.namespaces.eip155 && p.session.namespaces.eip155.accounts) || [];
    for (var i = 0; i < stored.length; i++) {
      var m = /^eip155:(\d+):/.exec(stored[i]);
      if (m) return Number(m[1]);
    }
    return null;
  }

  function getProvider() {
    if (provider) return Promise.resolve(provider);
    if (!available()) return Promise.reject(new Error("WalletConnect is not configured."));
    return loadLib().then(function (EthereumProvider) {
      var chainIds = Object.keys(CHAINS).map(Number).filter(Boolean);
      var preferred = Number(CFG.defaultChainId) || 56;
      if (chainIds.indexOf(preferred) === -1) chainIds.unshift(preferred);
      else chainIds.sort(function (a, b) { return a === preferred ? -1 : b === preferred ? 1 : 0; });
      return EthereumProvider.init({
        projectId: projectId(),
        chains: chainIds,
        showQrModal: false,
        rpcMap: rpcMap(),
        logger: "error",
        metadata: {
          name: CFG.brand || "0FEE",
          description: CFG.shortDescription || "Multi-chain swaps with a 0% platform fee.",
          url: location.origin + "/",
          icons: [iconUrl()]
        }
      }).then(function (p) {
        p.on("display_uri", function (u) {
          uri = u;
          renderQr(u);
          renderWallets(u);
          setBusy(false);
          setStatus("Scan the code with your wallet, or pick your wallet app below.");
        });
        p.on("accountsChanged", function (accounts) { hooks.accounts && hooks.accounts(accounts); });
        p.on("chainChanged", function (hex) { hooks.chain && hooks.chain(parseInt(hex, 16)); });
        p.on("disconnect", function () { clearSession(); hooks.disconnect && hooks.disconnect(); });
        provider = p;
        return p;
      });
    });
  }

  /* ------------------------------------------------------------------ modal */
  function setStatus(text) {
    var el = $("wcStatus");
    if (el) el.textContent = text;
    hooks.status && hooks.status(text);
  }

  function setBusy(busy) {
    var wrap = $("wcQrWrap");
    if (!wrap) return;
    wrap.classList.toggle("is-busy", !!busy);
  }

  function renderQr(u) {
    var box = $("wcQr");
    if (!box) return;
    if (!u || !window.qrcode) {
      box.innerHTML = "";
      return;
    }
    var qr;
    try {
      qr = window.qrcode(0, "M");
      qr.addData(u);
      qr.make();
    } catch (e) {
      box.innerHTML = "";
      setStatus("This pairing code is too long for the on-screen code. Use the copy button instead.");
      return;
    }
    var n = qr.getModuleCount();
    var d = "";
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += "M" + c + " " + r + "h1v1h-1z";
      }
    }
    box.innerHTML =
      '<svg viewBox="0 0 ' + n + " " + n + '" role="img" aria-label="WalletConnect pairing code" shape-rendering="crispEdges">' +
      '<rect width="' + n + '" height="' + n + '" fill="#ffffff"></rect>' +
      '<path d="' + d + '" fill="#070a12"></path></svg>';
  }

  function renderWallets(u) {
    var box = $("wcWallets");
    if (!box) return;
    box.innerHTML = "";
    WALLETS.forEach(function (w, i) {
      var a = document.createElement("a");
      a.className = "wc-wallet" + (i === WALLETS.length - 1 && WALLETS.length % 2 ? " wc-wallet-wide" : "");
      a.href = u ? w.link(u) : "#";
      a.rel = "noopener";
      a.dataset.wallet = w.id;
      a.innerHTML = '<span class="wc-dot">' + w.name.slice(0, 1) + "</span><span>" + w.name + "</span>";
      a.addEventListener("click", function (ev) {
        if (!u) {
          ev.preventDefault();
          setStatus("Still preparing the pairing link — one moment.");
        }
      });
      box.appendChild(a);
    });
  }

  function choosePanel(wallets) {
    var box = $("wcChoose");
    if (!box) return;
    box.innerHTML = "";
    var label = document.createElement("p");
    label.className = "wc-label";
    label.textContent = "Installed in this browser";
    box.appendChild(label);

    wallets.forEach(function (item, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "wc-wallet";
      b.innerHTML = '<span class="wc-dot">' + (item.info && item.info.name ? item.info.name.slice(0, 1) : "W") + "</span><span>" +
        ((item.info && item.info.name) || "Browser wallet") + "</span>";
      b.addEventListener("click", function () { item.pick(); });
      box.appendChild(b);
    });

    var qr = document.createElement("button");
    qr.type = "button";
    qr.className = "wc-wallet wc-wallet-qr";
    qr.innerHTML = '<span class="wc-dot wc-dot-qr">▣</span><span>WalletConnect · QR code</span>';
    qr.addEventListener("click", function () { openQr(); });
    box.appendChild(qr);
  }

  function openModal() {
    var m = $("wcModal");
    if (!m) return;
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    m.hidden = false;
    document.body.classList.add("wc-open");
    var closeBtn = $("wcClose");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    var m = $("wcModal");
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove("wc-open");
  }

  function showQrPanel() {
    $("wcQrPanel").hidden = false;
    $("wcChoose").hidden = true;
    renderWallets(uri);
  }

  function openQr() {
    openModal();
    showQrPanel();
    setBusy(true);
    if (uri) { renderQr(uri); setStatus("Scan the code with your wallet, or open this page in the wallet app."); }
    else setStatus("Preparing the pairing link…");
  }

  /* -------------------------------------------------------------------- api */
  function on(event, cb) {
    if (event in hooks) hooks[event] = cb;
  }

  function remember(on) {
    try { if (on) localStorage.setItem(LS_KEY, "1"); else localStorage.removeItem(LS_KEY); } catch (e) { /* storage blocked */ }
  }

  function clearSession() {
    remember(false);
    uri = "";
    renderQr("");
  }

  function result(p) {
    return p.request({ method: "eth_accounts" }).then(function (accounts) {
      return { provider: p, accounts: accounts || [], chainId: chainOf(p) };
    });
  }

  function connect() {
    if (pending) return pending;
    openQr();
    pending = getProvider()
      .then(function (p) {
        if (p.session && p.accounts && p.accounts.length) return result(p);
        return p.enable().then(function () {
          remember(true);
          return result(p);
        });
      })
      .then(function (res) {
        if (res.accounts && res.accounts.length) remember(true);
        setStatus("Wallet connected.");
        setBusy(false);
        closeTimer = setTimeout(closeModal, 400);
        return res;
      })
      .catch(function (err) {
        setBusy(false);
        setStatus("Connection was not completed. Try scanning again.");
        throw err;
      })
      .finally(function () { pending = null; });
    return pending;
  }

  function restore() {
    if (!available()) return Promise.resolve(null);
    var saved = false;
    try { saved = localStorage.getItem(LS_KEY) === "1"; } catch (e) { saved = false; }
    if (!saved) return Promise.resolve(null);
    return getProvider()
      .then(function (p) {
        if (!p.session) { clearSession(); return null; }
        return result(p).then(function (res) {
          return res.accounts && res.accounts.length ? res : (clearSession(), null);
        });
      })
      .catch(function () { return null; });
  }

  /* Injected wallets + WalletConnect in one chooser (used when more than one
     browser wallet is announced, so the user picks instead of being guessed). */
  function openChooser(wallets) {
    openModal();
    $("wcChoose").hidden = false;
    $("wcQrPanel").hidden = true;
    choosePanel(wallets || []);
  }

  function isWalletConnectProvider(p) {
    return !!p && p === provider;
  }

  function dismiss() {
    closeModal();
  }

  function bind() {
    var m = $("wcModal");
    if (!m) return;
    m.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t && t.dataset && t.dataset.wcClose) return dismiss();
      var btn = t && t.closest ? t.closest("[data-wc-close]") : null;
      if (btn) dismiss();
    });
    var copy = $("wcCopy");
    if (copy) {
      copy.addEventListener("click", function () {
        if (!uri) { setStatus("Still preparing the pairing link — one moment."); return; }
        var done = function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy pairing link"; }, 1800); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(uri).then(done, function () { fallbackCopy(uri, done); });
        } else fallbackCopy(uri, done);
      });
    }
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !m.hidden) dismiss();
    });
  }

  function fallbackCopy(text, done) {
    var input = $("wcUriText");
    if (!input) return;
    input.value = text;
    input.hidden = false;
    input.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* leave it selectable */ }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();

  return {
    available: available,
    instance: function () { return provider; },
    connect: connect,
    restore: restore,
    openChooser: openChooser,
    open: openQr,
    dismiss: dismiss,
    on: on,
    isWalletConnectProvider: isWalletConnectProvider
  };
})();
