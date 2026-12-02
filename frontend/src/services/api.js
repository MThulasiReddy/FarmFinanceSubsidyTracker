import axios from "axios";

const API_BASE_URL =
  window.__ENV__?.API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ff_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

const resolveQueue = (error, token = null) => {
  pendingQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  pendingQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/login") &&
      !originalRequest.url?.includes("/auth/refresh")
    ) {
      const refresh = localStorage.getItem("ff_refresh_token");
      if (!refresh) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh,
        });
        const newAccess = res.data.access;
        localStorage.setItem("ff_access_token", newAccess);
        if (res.data.refresh) {
          localStorage.setItem("ff_refresh_token", res.data.refresh);
        }
        resolveQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError) {
        resolveQueue(refreshError, null);
        localStorage.removeItem("ff_access_token");
        localStorage.removeItem("ff_refresh_token");
        localStorage.removeItem("ff_user");
        window.location.href = "/login";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: (payload) => api.post("/auth/login/", payload).then((r) => r.data),
  register: (payload) => api.post("/auth/register/", payload).then((r) => r.data),
  me: () => api.get("/auth/me/").then((r) => r.data),
  changePassword: (payload) =>
    api.post("/auth/change-password/", payload).then((r) => r.data),
};

export const farmerService = {
  getProfile: () => api.get("/farmers/me/").then((r) => r.data),
  updateProfile: (payload) => api.patch("/farmers/me/", payload).then((r) => r.data),
  listFarmers: (params) => api.get("/farmers/", { params }).then((r) => r.data),
};

export const farmService = {
  list: (params) => api.get("/farms/", { params }).then((r) => r.data),
  create: (payload) => api.post("/farms/", payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/farms/${id}/`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/farms/${id}/`),
};

export const cropService = {
  list: (params) => api.get("/crops/", { params }).then((r) => r.data),
  create: (payload) => api.post("/crops/", payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/crops/${id}/`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/crops/${id}/`),
};

export const transactionService = {
  list: (params) => api.get("/transactions/", { params }).then((r) => r.data),
  summary: (params) =>
    api.get("/transactions/summary/", { params }).then((r) => r.data),
  create: (payload) => api.post("/transactions/", payload).then((r) => r.data),
  update: (id, payload) =>
    api.patch(`/transactions/${id}/`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/transactions/${id}/`),
};

export const loanService = {
  list: (params) => api.get("/loans/", { params }).then((r) => r.data),
  summary: () => api.get("/loans/summary/").then((r) => r.data),
  create: (payload) => api.post("/loans/", payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/loans/${id}/`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/loans/${id}/`),
  listRepayments: (params) =>
    api.get("/repayments/", { params }).then((r) => r.data),
  createRepayment: (payload) =>
    api.post("/repayments/", payload).then((r) => r.data),
  removeRepayment: (id) => api.delete(`/repayments/${id}/`),
};

export const subsidyService = {
  listSchemes: (params) => api.get("/subsidies/", { params }).then((r) => r.data),
  createScheme: (payload) => api.post("/subsidies/", payload).then((r) => r.data),
  updateScheme: (id, payload) =>
    api.patch(`/subsidies/${id}/`, payload).then((r) => r.data),
  removeScheme: (id) => api.delete(`/subsidies/${id}/`),
  checkEligibility: (id) =>
    api.get(`/subsidies/${id}/check-eligibility/`).then((r) => r.data),
  listApplications: (params) =>
    api.get("/subsidy-applications/", { params }).then((r) => r.data),
  submitApplication: (payload) =>
    api.post("/subsidy-applications/", payload).then((r) => r.data),
  withdrawApplication: (id) => api.delete(`/subsidy-applications/${id}/`),
  reviewApplication: (id, payload) =>
    api.patch(`/subsidy-applications/${id}/review/`, payload).then((r) => r.data),
};

export const notificationService = {
  list: (params) => api.get("/notifications/", { params }).then((r) => r.data),
  unreadCount: () =>
    api.get("/notifications/unread-count/").then((r) => r.data),
  markRead: (id) =>
    api.patch(`/notifications/${id}/mark-read/`).then((r) => r.data),
  markAllRead: () =>
    api.post("/notifications/mark-all-read/").then((r) => r.data),
  sendNotice: (payload) =>
    api.post("/notifications/send/", payload).then((r) => r.data),
};

export const reportService = {
  farmerSummary: (params) =>
    api.get("/reports/summary/", { params }).then((r) => r.data),
  adminOverview: () => api.get("/reports/admin-overview/").then((r) => r.data),
};

export const aiAdvisorService = {
  getInsights: () => api.get("/ai-advisor/insights/").then((r) => r.data),
  getHistory: () => api.get("/ai-advisor/history/").then((r) => r.data),
  clearHistory: () => api.delete("/ai-advisor/history/").then((r) => r.data),
  askQuestion: (question) =>
    api.post("/ai-advisor/chat/", { question }).then((r) => r.data),
};

export default api;
