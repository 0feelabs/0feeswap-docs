/* ==========================================================================
   0FEE — share the site (2026-11-28)

   One small button, no campaign behind it: it shares https://0feeswap.com/ .
     · mobile / supported browsers → the native share sheet (navigator.share)
     · anywhere else, or if sharing fails → the address is copied instead and a
       "Link copied" toast confirms it
   Nothing is tracked, nothing is rewarded, no invite or referral code exists.
   ========================================================================== */
(() => {
  "use strict";

  if (window.__0feeShare) return;
  window.__0feeShare = true;

  const SHARE_URL = "https://0feeswap.com/";
  const HEAD = "0FEE — Zero-Fee Multi-Chain Swap";

  const TEXT = {
    en: {
      label: "Share",
      aria: "Share 0FEE",
      text: "Swap across six chains with a 0% platform fee.",
      copied: "Link copied",
      failed: "Could not copy the link"
    },
    ja: {
      label: "共有",
      aria: "0FEE を共有",
      text: "6つのチェーンで、プラットフォーム手数料0%のスワップ。",
      copied: "リンクをコピーしました",
      failed: "リンクをコピーできませんでした"
    },
    zh: {
      label: "分享",
      aria: "分享 0FEE",
      text: "支持六条链，平台手续费 0%。",
      copied: "链接已复制",
      failed: "无法复制链接"
    },
    es: {
      label: "Compartir",
      aria: "Compartir 0FEE",
      text: "Swaps en seis cadenas con 0% de comisión.",
      copied: "Enlace copiado",
      failed: "No se pudo copiar el enlace"
    },
    ar: {
      label: "مشاركة",
      aria: "مشاركة 0FEE",
      text: "تبديل عبر ست سلاسل برسوم منصة 0%.",
      copied: "تم نسخ الرابط",
      failed: "تعذّر نسخ الرابط"
    },
    id: {
      label: "Bagikan",
      aria: "Bagikan 0FEE",
      text: "Swap di enam rantai dengan biaya platform 0%.",
      copied: "Tautan disalin",
      failed: "Tidak bisa menyalin tautan"
    },
    vi: {
      label: "Chia sẻ",
      aria: "Chia sẻ 0FEE",
      text: "Hoán đổi trên sáu chuỗi với phí nền tảng 0%.",
      copied: "Đã sao chép liên kết",
      failed: "Không sao chép được liên kết"
    }
  };

  function dict() {
    const raw = (document.documentElement.lang || "en").toLowerCase();
    return TEXT[raw] || TEXT[raw.split("-")[0]] || TEXT.en;
  }

  /* ---------------------------------------------------------------- toast */
  function toast(msg, ok) {
    if (!document.body) return;
    let wrap = document.getElementById("toasts");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      wrap.id = "toasts";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = "toast " + (ok ? "ok" : "err");
    el.setAttribute("role", "status");
    const span = document.createElement("span");
    span.textContent = msg;
    el.appendChild(span);
    wrap.appendChild(el);
    setTimeout(() => el.remove(), ok ? 2600 : 4000);
  }

  /* -------------------------------------------------------------- clipboard */
  function legacyCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.left = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  async function copy(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    return legacyCopy(text);
  }

  /* ----------------------------------------------------------------- share */
  let busy = false;

  async function share() {
    const t = dict();
    if (busy) return;
    busy = true;
    try {
      if (navigator.share) {
        try {
          await navigator.share({ title: HEAD, text: t.text, url: SHARE_URL });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return; // the person backed out
          // anything else → fall through to copying
        }
      }
      const ok = await copy(SHARE_URL);
      toast(ok ? t.copied : t.failed, ok);
    } finally {
      busy = false;
    }
  }

  /* -------------------------------------------------------------- wiring */
  function label() {
    const t = dict();
    document.querySelectorAll("[data-share]").forEach((btn) => {
      btn.setAttribute("aria-label", t.aria);
      btn.setAttribute("title", t.aria);
      const span = btn.querySelector(".sh-label");
      if (span) span.textContent = t.label;
    });
  }

  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("[data-share]") : null;
    if (!btn) return;
    ev.preventDefault();
    share();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", label, { once: true });
  else label();
})();
