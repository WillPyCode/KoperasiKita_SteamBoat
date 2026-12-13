/* Label aktivitas audit log: singkat dan mudah dibaca. */

const AKTIVITAS = {
  "ACC Anggota": "Anggota disetujui",
  "Tolak Anggota": "Anggota ditolak",
  "Hapus Anggota": "Anggota dihapus",
  "Batalkan Verifikasi Anggota": "Verifikasi dibatalkan",
  "ACC Tenant": "Tenant disetujui",
  "Tolak Tenant": "Tenant ditolak",
  "Hapus Tenant": "Tenant dihapus",
  "Tambah Event": "Event ditambah",
  "Edit Event": "Event diubah",
  "Hapus Event": "Event dihapus",
  "Tambah Lapak": "Lapak ditambah",
  "Edit Lapak": "Lapak diubah",
  "Hapus Lapak": "Lapak dihapus",
  "Tambah Produk": "Produk ditambah",
  "Edit Produk": "Produk diubah",
  "Hapus Produk": "Produk dihapus",
  "Buat Pesanan": "Pesanan dibuat",
  "Hapus Pesanan": "Pesanan dihapus",
  "Batalkan Pesanan": "Pesanan dibatalkan",
  "Pesanan Selesai": "Pesanan diterima",
  "Verifikasi Pesanan": "Status pesanan diubah",
  "Ubah Status Dana Darurat": "Status pinjaman diubah",
  "Ajukan Dana Darurat": "Pinjaman diajukan",
  "Hapus Dana Darurat": "Pinjaman dihapus",
  "Tambah Admin": "Admin ditambah",
  "Edit Admin": "Admin diubah",
  "Hapus Admin": "Admin dihapus",
  "Edit Profil Admin": "Profil diubah",
  "Simpan Pengaturan Sistem": "Pengaturan disimpan",
  "Ubah Kata Sandi": "Kata sandi diubah",
  "Unggah Berkas": "Berkas diunggah",
  "Unggah Bukti Transfer": "Bukti transfer diunggah",
  "Checkout Keranjang": "Checkout keranjang",
  "Checkout Semua Lapak": "Checkout semua lapak",
  "Registrasi Akun": "Akun didaftarkan",
  "Daftar Ulang Mahasiswa": "Pendaftaran ulang",
  "Login Admin": "Login",
  "Logout Admin": "Logout"
};

export function labelAktivitas(nilai) {
  if (!nilai) return "-";
  return AKTIVITAS[nilai] || nilai;
}
