/* Menyesuaikan ukuran font otomatis untuk angka (harga, saldo, stok)
   agar tidak keluar dari kotak atau layar. */

const NUMERIC_RE =
  /^(?:[+\-−]\s*)?(?:Rp\.?\s?[\d.,]+(?:\s?(?:rb|jt|ribu|juta))?|Stok\s+\d+|\d[\d.,]*(?:\s?(?:rb|jt|%|x|item|pcs|orang))?)$/i;

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "OPTION",
  "svg",
  "path"
]);

const MIN_FONT_PX = 8;

function siapkan(el) {
  const style = getComputedStyle(el);
  if (style.display === "inline") {
    el.style.display = "inline-block";
  }
  el.style.whiteSpace = "nowrap";
  el.style.maxWidth = "100%";
  el.style.minWidth = "0";
}

function sesuaikan(el) {
  if (!el || !el.isConnected) return;
  if (SKIP_TAGS.has(el.tagName) || el.closest("svg")) return;

  el.style.removeProperty("font-size");

  const lebar = el.clientWidth;
  if (lebar <= 0) return;

  siapkan(el);

  if (el.scrollWidth <= lebar + 0.5) return;

  const ukuranAwal =
    parseFloat(getComputedStyle(el).fontSize) || 14;
  let ukuran = ukuranAwal;

  for (
    let i = 0;
    i < 30 && el.scrollWidth > lebar + 0.5 && ukuran > MIN_FONT_PX;
    i += 1
  ) {
    const rasio = lebar / el.scrollWidth;
    ukuran = Math.max(MIN_FONT_PX, ukuran * Math.min(0.96, rasio * 0.98));
    el.style.fontSize = `${ukuran}px`;
  }
}

function kandidatAngka(el) {
  if (!el || el.children.length > 0) return false;
  if (SKIP_TAGS.has(el.tagName) || el.closest("svg")) return false;

  const teks = (el.textContent || "").trim();
  if (!teks || teks.length > 40) return false;
  if (!/\d/.test(teks)) return false;

  return NUMERIC_RE.test(teks);
}

let terjadwal = false;

function jalankan() {
  terjadwal = false;
  const semua = document.querySelectorAll(
    "strong, span, b, small, h1, h2, h3, h4, p, dd, dt, td, th, div, button, a"
  );

  for (const el of semua) {
    if (kandidatAngka(el)) sesuaikan(el);
  }
}

function jadwalkan() {
  if (terjadwal) return;
  terjadwal = true;
  requestAnimationFrame(jalankan);
}

export function pasangAutoFitAngka() {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};

  jadwalkan();

  const pengamat = new MutationObserver(jadwalkan);
  pengamat.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });

  window.addEventListener("resize", jadwalkan);
  window.addEventListener("orientationchange", jadwalkan);

  return () => {
    pengamat.disconnect();
    window.removeEventListener("resize", jadwalkan);
    window.removeEventListener("orientationchange", jadwalkan);
  };
}
