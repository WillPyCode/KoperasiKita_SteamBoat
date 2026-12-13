/* ATURAN DANA DARURAT — NILAI CADANGAN SEBELUM KUTIPAN BACKEND */

export const QUOTE_PINJAMAN_AWAL = {
  principal: 0,
  adminFee: 0,
  disbursed: 0,
  repayment: 0,
  valid: false,
  min: 50000,
  max: 500000
};

export function batasiNominalPinjaman(value, maksimal = QUOTE_PINJAMAN_AWAL.max) {
  const angka = Math.round(Number(value) || 0);

  if (angka < 0) return 0;

  return Math.min(maksimal, angka);
}
