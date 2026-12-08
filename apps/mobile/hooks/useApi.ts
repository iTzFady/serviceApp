import { useToken } from "@/context/TokenContext";
import axios from "axios";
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
        if (token && error.response?.status === 401) {
          void removeToken(token).catch(() => {});
        }
        return Promise.reject(error);
      },
    );
    return api;
  }, [token, removeToken]);
};
