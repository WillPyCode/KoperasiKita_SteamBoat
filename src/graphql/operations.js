/**
 * Daftar operasi GraphQL untuk web KoperasiKita.
 * Setiap field GraphQL memetakan ke satu aksi bisnis di router internal
 * (handler Express yang sama dengan REST /api/v2 untuk aplikasi Android).
 *
 * name   : nama field GraphQL (query/mutation)
 * kind   : query | mutation
 * method : metode HTTP internal (GET/POST/PUT/DELETE)
 * path   : template path internal (:param = argumen GraphQL String!)
 * query  : argumen query-string opsional (GraphQL String)
 * body   : true bila aksi menerima input: JSON
 */
const daftar = [];

function op(kind, method, path, name, query = [], body) {
  daftar.push({
    name,
    kind,
    method,
    path,
    query,
    body: body === undefined ? !["GET", "DELETE"].includes(method) : Boolean(body),
  });
}

/* ---------- QUERY ---------- */
op("query", "GET", "/health", "health");
op("query", "GET", "/v2/bootstrap", "adminBootstrap");
op("query", "GET", "/v2/profile", "adminProfile");
op("query", "GET", "/v2/emergency-loans/quote", "adminLoanQuote", ["principal"]);
op("query", "GET", "/v2/finance/report", "adminFinanceReport", ["periode"]);

op("query", "GET", "/v2/public/qris/:token", "publicQris");
op("query", "GET", "/v2/public/qris-grup/:grup", "publicQrisGrup");
op("query", "GET", "/v2/public/pajak/:token", "publicPajak");

op("query", "GET", "/v2/student/bootstrap", "studentBootstrap");
op("query", "GET", "/v2/student/products", "studentProducts", [
  "limit",
  "search",
  "kategori",
  "harga_min",
  "harga_maks",
  "sort",
]);
op("query", "GET", "/v2/student/cart", "studentCart");
op("query", "GET", "/v2/student/lapak", "studentLapak");
op("query", "GET", "/v2/student/events", "studentEvents");
op("query", "GET", "/v2/student/orders/:id", "studentOrder");
op("query", "GET", "/v2/student/orders/:id/qris", "studentOrderQris");
op("query", "GET", "/v2/student/orders/grup/:grup/qris", "studentGroupQris");
op("query", "GET", "/v2/student/pajak", "studentPajak");
op("query", "GET", "/v2/student/emergency-loans/quote", "studentLoanQuote", [
  "principal",
]);
op("query", "GET", "/v2/student/pool", "studentPool");

/* ---------- MUTATION: AUTENTIKASI & PUBLIK ---------- */
op("mutation", "POST", "/auth/login", "adminLogin");
op("mutation", "POST", "/auth/register", "adminRegister");
op("mutation", "PUT", "/auth/password", "adminChangePassword");

op("mutation", "POST", "/v2/public/student-login", "studentLogin");
op("mutation", "POST", "/v2/public/register-student", "studentRegister");
op("mutation", "POST", "/v2/public/password-reset/request", "passwordResetRequest");
op("mutation", "POST", "/v2/public/password-reset/confirm", "passwordResetConfirm");

op("mutation", "POST", "/v2/public/qris/:token/confirm", "publicQrisConfirm");
op("mutation", "POST", "/v2/public/qris-grup/:grup/confirm", "publicQrisGrupConfirm");
op("mutation", "POST", "/v2/public/pajak/:token/confirm", "publicPajakConfirm");

/* ---------- MUTATION: ADMIN ---------- */
op("mutation", "PUT", "/v2/profile", "adminUpdateProfile");
op("mutation", "PUT", "/v2/system", "adminUpdateSystem");

op("mutation", "PUT", "/v2/members/:id/verify", "adminVerifyMember");
op("mutation", "DELETE", "/v2/members/:id", "adminDeleteMember");
op("mutation", "PUT", "/v2/members/:id/password", "adminResetMemberPassword");

op("mutation", "POST", "/v2/master-students", "adminCreateMasterStudent");
op("mutation", "PUT", "/v2/master-students/:id", "adminUpdateMasterStudent");
op("mutation", "DELETE", "/v2/master-students/:id", "adminDeleteMasterStudent");

op("mutation", "POST", "/v2/lapaks", "adminCreateLapak");
op("mutation", "PUT", "/v2/lapaks/:id", "adminUpdateLapak");
op("mutation", "DELETE", "/v2/lapaks/:id", "adminDeleteLapak");

op("mutation", "POST", "/v2/products", "adminCreateProduct");
op("mutation", "PUT", "/v2/products/:id", "adminUpdateProduct");
op("mutation", "DELETE", "/v2/products/:id", "adminDeleteProduct");

op("mutation", "POST", "/v2/orders", "adminCreateOrder");
op("mutation", "PUT", "/v2/orders/:id/status", "adminUpdateOrderStatus");
op("mutation", "PUT", "/v2/orders/:id", "adminUpdateOrder");
op("mutation", "DELETE", "/v2/orders/:id", "adminDeleteOrder");
op("mutation", "DELETE", "/v2/orders", "adminDeleteOrders", [], true);

op("mutation", "POST", "/v2/events", "adminCreateEvent");
op("mutation", "PUT", "/v2/events/:id", "adminUpdateEvent");
op("mutation", "DELETE", "/v2/events/:id", "adminDeleteEvent");

op("mutation", "POST", "/v2/event-tenants", "adminCreateTenant");
op("mutation", "PUT", "/v2/event-tenants/:id/status", "adminUpdateTenantStatus");
op("mutation", "DELETE", "/v2/event-tenants/:id", "adminDeleteTenant");

op("mutation", "POST", "/v2/emergency-loans", "adminCreateLoan");
op("mutation", "PUT", "/v2/emergency-loans/:id/status", "adminUpdateLoanStatus");
op("mutation", "DELETE", "/v2/emergency-loans/:id", "adminDeleteLoan");

op("mutation", "POST", "/v2/logs", "adminCreateLog");
op("mutation", "DELETE", "/v2/logs/:id", "adminDeleteLog");
op("mutation", "DELETE", "/v2/logs", "adminClearLogs", [], true);

op("mutation", "POST", "/v2/admins", "adminCreateAdmin");
op("mutation", "PUT", "/v2/admins/:id", "adminUpdateAdmin");
op("mutation", "DELETE", "/v2/admins/:id", "adminDeleteAdmin");

op("mutation", "PUT", "/v2/wallet-topups/:id/status", "adminUpdateWalletTopup");

/* ---------- MUTATION: MAHASISWA ---------- */
op("mutation", "PUT", "/v2/student/profile", "studentUpdateProfile");
op("mutation", "PUT", "/v2/student/password", "studentChangePassword");
op("mutation", "PUT", "/v2/student/emergency-loans/:id/cancel", "studentCancelLoan");
op("mutation", "DELETE", "/v2/student/emergency-loans/:id", "studentDeleteLoan");

op("mutation", "POST", "/v2/student/lapak", "studentCreateLapak");
op("mutation", "PUT", "/v2/student/lapak/:id", "studentUpdateLapak");

op("mutation", "POST", "/v2/student/products", "studentCreateProduct");
op("mutation", "PUT", "/v2/student/products/:id", "studentUpdateProduct");
op("mutation", "DELETE", "/v2/student/products/:id", "studentDeleteProduct");

op("mutation", "POST", "/v2/student/cart", "studentAddCart");
op("mutation", "PUT", "/v2/student/cart/:id", "studentUpdateCart");
op("mutation", "DELETE", "/v2/student/cart/:id", "studentDeleteCart");
op("mutation", "DELETE", "/v2/student/cart", "studentClearCart");

op("mutation", "POST", "/v2/student/orders/checkout", "studentCheckout");
op("mutation", "POST", "/v2/student/orders/checkout-all", "studentCheckoutAll");
op("mutation", "POST", "/v2/student/orders", "studentCreateOrder");
op("mutation", "PUT", "/v2/student/orders/:id/cancel", "studentCancelOrder");
op("mutation", "POST", "/v2/student/orders/:id/selesai", "studentCompleteOrder");
op("mutation", "DELETE", "/v2/student/orders/:id", "studentDeleteOrder");
op("mutation", "PUT", "/v2/student/orders/:id/proof", "studentUploadProof");
op("mutation", "POST", "/v2/student/orders/:id/qris/pay", "studentPayOrderQris");
op("mutation", "POST", "/v2/student/orders/grup/:grup/qris/pay", "studentGroupPay");
op("mutation", "POST", "/v2/student/orders/grup/:grup/selesai", "studentCompleteGroup");
op("mutation", "POST", "/v2/student/orders/grup/:grup/batal", "studentCancelGroup");
op("mutation", "DELETE", "/v2/student/orders/grup/:grup", "studentDeleteGroup");
op("mutation", "POST", "/v2/student/orders/batal-semua", "studentCancelAllOrders");
op("mutation", "DELETE", "/v2/student/orders/riwayat/dibatalkan", "studentClearCancelledHistory");

op("mutation", "POST", "/v2/student/pajak/:id/bayar", "studentPayPajakSaldo");
op("mutation", "POST", "/v2/student/pajak/:id/qris", "studentPayPajakQris");

op("mutation", "POST", "/v2/student/event-tenants", "studentRegisterTenant");
op("mutation", "POST", "/v2/student/emergency-loans", "studentApplyLoan");
op("mutation", "POST", "/v2/student/emergency-loans/:id/bayar", "studentRepayLoan");

op("mutation", "POST", "/v2/student/wallet/topup/request", "studentTopup");
op("mutation", "POST", "/v2/student/wallet/topup/confirm", "studentTopupConfirm");

module.exports = daftar;
