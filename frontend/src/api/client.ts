import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api/v1",
  withCredentials: true,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem("spendwise_access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshRequest: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthenticationRequest = original?.url?.includes("/auth/login")
      || original?.url?.includes("/auth/signup")
      || original?.url?.includes("/auth/refresh");
    if (error.response?.status !== 401 || !original || original._retry || isAuthenticationRequest) {
      return Promise.reject(error);
    }

    original._retry = true;
    refreshRequest ??= axios
      .post<{ access_token: string }>(
        `${api.defaults.baseURL}/auth/refresh`,
        {},
        { withCredentials: true },
      )
      .then(({ data }) => {
        localStorage.setItem("spendwise_access_token", data.access_token);
        return data.access_token;
      })
      .finally(() => {
        refreshRequest = null;
      });

    try {
      const token = await refreshRequest;
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch (refreshError) {
      localStorage.removeItem("spendwise_access_token");
      window.dispatchEvent(new CustomEvent("spendwise:session-expired"));
      return Promise.reject(refreshError);
    }
  },
);

export default api;
