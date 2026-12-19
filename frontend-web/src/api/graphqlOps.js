/* AUTO-GENERATED dari src/graphql/operations.js — jalankan: npm run gql:client */
export const GRAPHQL_OPS = [
  {
    "name": "health",
    "kind": "query",
    "method": "GET",
    "path": "/health",
    "query": [],
    "body": false
  },
  {
    "name": "adminBootstrap",
    "kind": "query",
    "method": "GET",
    "path": "/v2/bootstrap",
    "query": [],
    "body": false
  },
  {
    "name": "adminProfile",
    "kind": "query",
    "method": "GET",
    "path": "/v2/profile",
    "query": [],
    "body": false
  },
  {
    "name": "adminLoanQuote",
    "kind": "query",
    "method": "GET",
    "path": "/v2/emergency-loans/quote",
    "query": [
      "principal"
    ],
    "body": false
  },
  {
    "name": "adminFinanceReport",
    "kind": "query",
    "method": "GET",
    "path": "/v2/finance/report",
    "query": [
      "periode"
    ],
    "body": false
  },
  {
    "name": "publicQris",
    "kind": "query",
    "method": "GET",
    "path": "/v2/public/qris/:token",
    "query": [],
    "body": false
  },
  {
    "name": "publicQrisGrup",
    "kind": "query",
    "method": "GET",
    "path": "/v2/public/qris-grup/:grup",
    "query": [],
    "body": false
  },
  {
    "name": "publicPajak",
    "kind": "query",
    "method": "GET",
    "path": "/v2/public/pajak/:token",
    "query": [],
    "body": false
  },
  {
    "name": "studentBootstrap",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/bootstrap",
    "query": [],
    "body": false
  },
  {
    "name": "studentProducts",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/products",
    "query": [
      "limit",
      "search",
      "kategori",
      "harga_min",
      "harga_maks",
      "sort"
    ],
    "body": false
  },
  {
    "name": "studentCart",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/cart",
    "query": [],
    "body": false
  },
  {
    "name": "studentLapak",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/lapak",
    "query": [],
    "body": false
  },
  {
    "name": "studentEvents",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/events",
    "query": [],
    "body": false
  },
  {
    "name": "studentOrder",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/orders/:id",
    "query": [],
    "body": false
  },
  {
    "name": "studentOrderQris",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/orders/:id/qris",
    "query": [],
    "body": false
  },
  {
    "name": "studentGroupQris",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/orders/grup/:grup/qris",
    "query": [],
    "body": false
  },
  {
    "name": "studentPajak",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/pajak",
    "query": [],
    "body": false
  },
  {
    "name": "studentLoanQuote",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/emergency-loans/quote",
    "query": [
      "principal"
    ],
    "body": false
  },
  {
    "name": "studentPool",
    "kind": "query",
    "method": "GET",
    "path": "/v2/student/pool",
    "query": [],
    "body": false
  },
  {
    "name": "adminLogin",
    "kind": "mutation",
    "method": "POST",
    "path": "/auth/login",
    "query": [],
    "body": true
  },
  {
    "name": "adminRegister",
    "kind": "mutation",
    "method": "POST",
    "path": "/auth/register",
    "query": [],
    "body": true
  },
  {
    "name": "adminChangePassword",
    "kind": "mutation",
    "method": "PUT",
    "path": "/auth/password",
    "query": [],
    "body": true
  },
  {
    "name": "studentLogin",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/student-login",
    "query": [],
    "body": true
  },
  {
    "name": "studentRegister",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/register-student",
    "query": [],
    "body": true
  },
  {
    "name": "passwordResetRequest",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/password-reset/request",
    "query": [],
    "body": true
  },
  {
    "name": "passwordResetConfirm",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/password-reset/confirm",
    "query": [],
    "body": true
  },
  {
    "name": "publicQrisConfirm",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/qris/:token/confirm",
    "query": [],
    "body": true
  },
  {
    "name": "publicQrisGrupConfirm",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/qris-grup/:grup/confirm",
    "query": [],
    "body": true
  },
  {
    "name": "publicPajakConfirm",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/public/pajak/:token/confirm",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateProfile",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/profile",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateSystem",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/system",
    "query": [],
    "body": true
  },
  {
    "name": "adminVerifyMember",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/members/:id/verify",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteMember",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/members/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminResetMemberPassword",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/members/:id/password",
    "query": [],
    "body": true
  },
  {
    "name": "adminCreateMasterStudent",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/master-students",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateMasterStudent",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/master-students/:id",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteMasterStudent",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/master-students/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminCreateLapak",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/lapaks",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateLapak",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/lapaks/:id",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteLapak",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/lapaks/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminCreateProduct",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/products",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateProduct",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/products/:id",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteProduct",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/products/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminCreateOrder",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/orders",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateOrderStatus",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/orders/:id/status",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateOrder",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/orders/:id",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteOrder",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/orders/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminDeleteOrders",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/orders",
    "query": [],
    "body": true
  },
  {
    "name": "adminCreateEvent",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/events",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateEvent",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/events/:id",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteEvent",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/events/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminCreateTenant",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/event-tenants",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateTenantStatus",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/event-tenants/:id/status",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteTenant",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/event-tenants/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminCreateLoan",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/emergency-loans",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateLoanStatus",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/emergency-loans/:id/status",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteLoan",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/emergency-loans/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminCreateLog",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/logs",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteLog",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/logs/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminClearLogs",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/logs",
    "query": [],
    "body": true
  },
  {
    "name": "adminCreateAdmin",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/admins",
    "query": [],
    "body": true
  },
  {
    "name": "adminUpdateAdmin",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/admins/:id",
    "query": [],
    "body": true
  },
  {
    "name": "adminDeleteAdmin",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/admins/:id",
    "query": [],
    "body": false
  },
  {
    "name": "adminUpdateWalletTopup",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/wallet-topups/:id/status",
    "query": [],
    "body": true
  },
  {
    "name": "studentUpdateProfile",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/profile",
    "query": [],
    "body": true
  },
  {
    "name": "studentChangePassword",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/password",
    "query": [],
    "body": true
  },
  {
    "name": "studentCancelLoan",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/emergency-loans/:id/cancel",
    "query": [],
    "body": true
  },
  {
    "name": "studentDeleteLoan",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/emergency-loans/:id",
    "query": [],
    "body": false
  },
  {
    "name": "studentCreateLapak",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/lapak",
    "query": [],
    "body": true
  },
  {
    "name": "studentUpdateLapak",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/lapak/:id",
    "query": [],
    "body": true
  },
  {
    "name": "studentCreateProduct",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/products",
    "query": [],
    "body": true
  },
  {
    "name": "studentUpdateProduct",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/products/:id",
    "query": [],
    "body": true
  },
  {
    "name": "studentDeleteProduct",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/products/:id",
    "query": [],
    "body": false
  },
  {
    "name": "studentAddCart",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/cart",
    "query": [],
    "body": true
  },
  {
    "name": "studentUpdateCart",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/cart/:id",
    "query": [],
    "body": true
  },
  {
    "name": "studentDeleteCart",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/cart/:id",
    "query": [],
    "body": false
  },
  {
    "name": "studentClearCart",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/cart",
    "query": [],
    "body": false
  },
  {
    "name": "studentCheckout",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/checkout",
    "query": [],
    "body": true
  },
  {
    "name": "studentCheckoutAll",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/checkout-all",
    "query": [],
    "body": true
  },
  {
    "name": "studentCreateOrder",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders",
    "query": [],
    "body": true
  },
  {
    "name": "studentCancelOrder",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/orders/:id/cancel",
    "query": [],
    "body": true
  },
  {
    "name": "studentCompleteOrder",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/:id/selesai",
    "query": [],
    "body": true
  },
  {
    "name": "studentDeleteOrder",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/orders/:id",
    "query": [],
    "body": false
  },
  {
    "name": "studentUploadProof",
    "kind": "mutation",
    "method": "PUT",
    "path": "/v2/student/orders/:id/proof",
    "query": [],
    "body": true
  },
  {
    "name": "studentPayOrderQris",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/:id/qris/pay",
    "query": [],
    "body": true
  },
  {
    "name": "studentGroupPay",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/grup/:grup/qris/pay",
    "query": [],
    "body": true
  },
  {
    "name": "studentCompleteGroup",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/grup/:grup/selesai",
    "query": [],
    "body": true
  },
  {
    "name": "studentCancelGroup",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/grup/:grup/batal",
    "query": [],
    "body": true
  },
  {
    "name": "studentDeleteGroup",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/orders/grup/:grup",
    "query": [],
    "body": false
  },
  {
    "name": "studentCancelAllOrders",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/orders/batal-semua",
    "query": [],
    "body": true
  },
  {
    "name": "studentClearCancelledHistory",
    "kind": "mutation",
    "method": "DELETE",
    "path": "/v2/student/orders/riwayat/dibatalkan",
    "query": [],
    "body": false
  },
  {
    "name": "studentPayPajakSaldo",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/pajak/:id/bayar",
    "query": [],
    "body": true
  },
  {
    "name": "studentPayPajakQris",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/pajak/:id/qris",
    "query": [],
    "body": true
  },
  {
    "name": "studentRegisterTenant",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/event-tenants",
    "query": [],
    "body": true
  },
  {
    "name": "studentApplyLoan",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/emergency-loans",
    "query": [],
    "body": true
  },
  {
    "name": "studentRepayLoan",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/emergency-loans/:id/bayar",
    "query": [],
    "body": true
  },
  {
    "name": "studentTopup",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/wallet/topup/request",
    "query": [],
    "body": true
  },
  {
    "name": "studentTopupConfirm",
    "kind": "mutation",
    "method": "POST",
    "path": "/v2/student/wallet/topup/confirm",
    "query": [],
    "body": true
  }
];
