import axios from "axios";
import { toast } from "sonner";

export function getApiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api/v1",
  withCredentials: true,
});

// Also export as apiClient for consistency across the codebase
export const apiClient = api;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const isAuthCheck = error.config?.url?.includes("/auth/me");

    const isAuthPage = ["/login", "/register", "/forgot-password", "/reset-password"].includes(
      window.location.pathname,
    );

    // 401 — not logged in (skip on /auth/me check or auth routes)
    if (status === 401 && !isAuthCheck && !isAuthPage) {
      window.location.href = "/login";
      return Promise.reject(error);
    }

    // 403 + upgradeRequired — plan gate hit, redirect to pricing page
    if (status === 403 && data?.upgradeRequired) {
      toast.error(data?.error?.message ?? "This feature requires Premium.", {
        action: {
          label: "Upgrade",
          onClick: () => { window.location.href = "/pricing"; },
        },
        duration: 5000,
      });
      return Promise.reject(error);
    }

    return Promise.reject(error);
  },
);

