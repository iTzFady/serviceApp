import { useToken } from "@/context/TokenContext";
import axios, { AxiosHeaders } from "axios";
import { useMemo } from "react";

export const useApi = () => {
  const { token, removeToken } = useToken();

  return useMemo(() => {
    const api = axios.create({
      baseURL: process.env.EXPO_PUBLIC_API_URL,
      timeout: 15000,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    api.interceptors.response.use(
      (response) => response,
      (error) => {
        const path = error.config?.url?.split("?")[0];
        const publicAccountAction = /^\/api\/user\/(login|register|forgot-password|reset-password|confirm-email)$/i.test(path ?? "");
        if (token && !publicAccountAction && error.response?.status === 401 &&
            AxiosHeaders.from(error.config?.headers).get("Authorization") === `Bearer ${token}`) {
          void removeToken(token).catch(() => {});
        }
        return Promise.reject(error);
      },
    );
    return api;
  }, [token, removeToken]);
};
