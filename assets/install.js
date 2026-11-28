/* ==========================================================================
   0FEE — home-screen install helper (2026-11-28)

   What it does
     · registers /sw.js (network-first, stores nothing — see sw.js)
     · Android / Chromium: a small "Install 0FEE App" bar as soon as the
       browser fires beforeinstallprompt; tapping it opens the native prompt
     · iPhone / iPad Safari: a "Share → Add to Home Screen" hint, because that
       browser has no install event at all

   When it stays out of the way
     · already running as an installed app (display-mode standalone)
     · inside a wallet's in-app browser (TokenPocket, MetaMask, Trust, …) so a
       swap is never interrupted by a banner
     · after the person closed it (localStorage, 14 days) or installed it
   ========================================================================== */
(() => {
  "use strict";

  if (window.__0feeInstall) return;
  window.__0feeInstall = true;

  const SW_PATH = "/sw.js";
  const K_DISMISS = "0fee.install.dismissed.v1";
  const K_DONE = "0fee.install.done.v1";
  const DAY = 86400000;

  const ua = navigator.userAgent || "";

  const TEXT = {
    en: {
      title: "0FEE app",
      sub: "0% fee swaps, one tap away.",
      install: "Install 0FEE App",
      ios: "Tap Share → Add to Home Screen",
      close: "Close"
    },
    ja: {
      title: "0FEE アプリ",
      sub: "手数料0%のスワップをすぐに。",
      install: "0FEE アプリをインストール",
      ios: "共有 → ホーム画面に追加",
      close: "閉じる"
    },
    zh: {
      title: "0FEE 应用",
      sub: "0% 手续费兑换，一键打开。",
      install: "安装 0FEE 应用",
      ios: "点按 共享 → 添加到主屏幕",
      close: "关闭"
    },
    es: {
      title: "App 0FEE",
      sub: "Swaps con 0% de comisión, en un toque.",
      install: "Instalar la app 0FEE",
      ios: "Toca Compartir → Añadir a pantalla de inicio",
      close: "Cerrar"
    },
    ar: {
      title: "تطبيق 0FEE",
      sub: "مبادلات برسوم 0% من الشاشة الرئيسية.",
      install: "ثبّت تطبيق 0FEE",
      ios: "اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»",
      close: "إغلاق"
    },
    id: {
      title: "Aplikasi 0FEE",
      sub: "Swap biaya 0%, sekali ketuk.",
      install: "Pasang aplikasi 0FEE",
      ios: "Ketuk Bagikan → Tambahkan ke Layar Utama",
      close: "Tutup"
    },
    vi: {
      title: "Ứng dụng 0FEE",
      sub: "Hoán đổi phí 0%, một chạm.",
      install: "Cài ứng dụng 0FEE",
      ios: "Nhấn Chia sẻ → Thêm vào Màn hình chính",
      close: "Đóng"
    }
  };

  const SHARE_SVG =
    '<svg class="ib-share" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">' +
    '<path d="M12 3.2v10.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M8.3 6.7 12 3l3.7 3.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M6.1 11.2v8.1h11.8v-8.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    "</svg>";

  function texts() {
    const raw = (document.documentElement.lang || "en").toLowerCase();
    const base = raw.split("-")[0];
    return TEXT[raw] || TEXT[base] || TEXT.en;
  }

  /* ---------------------------------------------------------------- state */
  let deferred = null;
  let bar = null;
  let titleEl = null;
  let subEl = null;
  let goBtn = null;
  let closeEl = null;
  let mode = null;
  let shown = false;

  /* ------------------------------------------------------------ detection */
  function isStandalone() {
    try {
      if (window.matchMedia) {
        const qs = [
          "(display-mode: standalone)",
          "(display-mode: minimal-ui)",
          "(display-mode: fullscreen)",
          "(display-mode: window-controls-overlay)"
        ];
        for (let i = 0; i < qs.length; i++) {
          if (window.matchMedia(qs[i]).matches) return true;
        }
      }
    } catch (e) {}
    return navigator.standalone === true;
  }

  const WALLET_UA = /(MetaMask|TokenPocket|TrustWallet|Trust Wallet|Trust\/|imToken|CoinbaseWallet|Coinbase Wallet|OKApp|OKX|BitKeep|BitgetWallet|Bitget Wallet|MathWallet|SafePal|Zerion|Rainbow|AlphaWallet|Tokenary|OneKey|UniswapWallet|Phantom)/i;

  function injectedWalletOnMobile() {
    const eth = window.ethereum;
    if (!eth) return false;
    if (!/Android|iPhone|iPad|iPod/i.test(ua)) return false;
    return !!(
      eth.isMetaMask ||
      eth.isTokenPocket ||
      eth.isTrust ||
      eth.isTrustWallet ||
      eth.isCoinbaseWallet ||
      eth.isOkxWallet ||
      eth.isBitKeep ||
      eth.isMathWallet ||
      eth.isRainbow ||
      eth.isSafePal ||
      eth.isZerion ||
      eth.isBitget ||
      eth.isImToken ||
      eth.isTokenary ||
      eth.isOneKey
    );
  }

  function walletBrowser() {
    return WALLET_UA.test(ua) || injectedWalletOnMobile();
  }

  function isIOS() {
    if (/iPad|iPhone|iPod/i.test(ua)) return true;
    return /Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  }

  function isIOSSafari() {
    if (!isIOS()) return false;
    if (/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|DuckDuckGo|Brave|Instagram|FBAN|FBAV|Line\/|KAKAOTALK|NAVER|DaumApps|Twitter|Threads/i.test(ua)) {
      return false;
    }
    return /Safari\//i.test(ua);
  }

  /* -------------------------------------------------------------- storage */
  function dismissed() {
    try {
      if (localStorage.getItem(K_DONE) === "1") return true;
      const raw = localStorage.getItem(K_DISMISS);
      if (!raw) return false;
      const o = JSON.parse(raw) || {};
      const days = typeof o.days === "number" ? o.days : 14;
      return Date.now() - (o.ts || 0) < days * DAY;
    } catch (e) {
      return false;
    }
  }

  function remember(days) {
    try {
      localStorage.setItem(K_DISMISS, JSON.stringify({ ts: Date.now(), days: days }));
    } catch (e) {}
  }

  function markInstalled() {
    try {
      localStorage.setItem(K_DONE, "1");
      localStorage.removeItem(K_DISMISS);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------- UI */
  function build() {
    const t = texts();
    bar = document.createElement("div");
    bar.className = "installbar";
    bar.id = "installBar";
    bar.hidden = true;
    bar.setAttribute("role", "dialog");
    bar.setAttribute("aria-label", t.title);

    const ico = document.createElement("img");
    ico.className = "ib-ico";
    ico.src = "/assets/icon-192.png";
    ico.alt = "";
    ico.width = 34;
    ico.height = 34;
    ico.decoding = "async";

    const copy = document.createElement("div");
    copy.className = "ib-copy";
    titleEl = document.createElement("b");
    titleEl.textContent = t.title;
    subEl = document.createElement("span");
    subEl.className = "ib-sub";
    subEl.textContent = t.sub;
    copy.appendChild(titleEl);
    copy.appendChild(subEl);

    goBtn = document.createElement("button");
    goBtn.type = "button";
    goBtn.className = "btn btn-primary ib-go";
    goBtn.textContent = t.install;

    closeEl = document.createElement("button");
    closeEl.type = "button";
    closeEl.className = "icon-btn ib-x";
    closeEl.setAttribute("aria-label", t.close);
    closeEl.textContent = "✕";

    bar.appendChild(ico);
    bar.appendChild(copy);
    bar.appendChild(goBtn);
    bar.appendChild(closeEl);

    goBtn.addEventListener("click", onInstall);
    closeEl.addEventListener("click", onClose);

    (document.body || document.documentElement).appendChild(bar);
  }

  function render(m) {
    const t = texts();
    titleEl.textContent = t.title;
    closeEl.setAttribute("aria-label", t.close);
    if (m === "ios") {
      subEl.innerHTML = SHARE_SVG + "<span>" + t.ios + "</span>";
      goBtn.hidden = true;
      bar.classList.add("is-ios");
    } else {
      subEl.textContent = t.sub;
      goBtn.textContent = t.install;
      goBtn.hidden = false;
      bar.classList.remove("is-ios");
    }
  }

  function show(m) {
    if (shown) return;
    if (isStandalone() || walletBrowser() || dismissed()) return;
    if (!document.body) return;
    if (!bar) build();
    mode = m;
    render(m);
    bar.hidden = false;
    document.body.classList.add("ib-on");
    shown = true;
  }

  function hide() {
    if (!bar) return;
    bar.hidden = true;
    document.body.classList.remove("ib-on");
    shown = false;
  }

  function onClose() {
    hide();
    remember(mode === "ios" ? 30 : 14);
  }

  function onInstall() {
    const ev = deferred;
    hide();
    if (!ev) return;
    deferred = null;
    try {
      ev.prompt();
    } catch (e) {
      remember(7);
      return;
    }
    const choice = ev.userChoice;
    if (choice && typeof choice.then === "function") {
      choice
        .then((c) => {
          if (c && c.outcome === "accepted") markInstalled();
          else remember(7);
        })
        .catch(() => {});
    }
  }

  /* ------------------------------------------------------------- lifecycle */
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    if (dismissed() || isStandalone() || walletBrowser()) return;
    setTimeout(() => show("chromium"), 900);
  });

  window.addEventListener("appinstalled", () => {
    deferred = null;
    markInstalled();
    hide();
  });

  if (isIOSSafari() && !isStandalone() && !walletBrowser() && !dismissed()) {
    const start = () => setTimeout(() => show("ios"), 2200);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
  }

  if ("serviceWorker" in navigator) {
    const register = () => navigator.serviceWorker.register(SW_PATH, { scope: "/" }).catch(() => {});
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }
})();
