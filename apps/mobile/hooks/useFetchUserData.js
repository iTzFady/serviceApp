import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "./useApi";

export const useFetchUserData = () => {
  const { updateUser } = useUser();
  const { token } = useToken();
  const api = useApi();
  const pending = useRef(null);
  const loaded = useRef(false);
  const [workers, setWorkers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    if (!token || pending.current) return;

    const abort = new AbortController();
    pending.current = abort;
    (loaded.current ? setRefreshing : setLoading)(true);
    setFailed(false);

    try {
      const options = { signal: abort.signal };
      const [profile, directory, activeRequests] = await Promise.all([
        api.get("/api/user/me", options),
        api.get("/api/user/workers", options),
        api.get("/api/requests/getClientRequests", options),
      ]);
      if (abort.signal.aborted) return;
      updateUser(profile.data);
      setWorkers(directory.data);
      setRequests(activeRequests.data);
      loaded.current = true;
    } catch (error) {
      if (!abort.signal.aborted && error.response?.status !== 401) setFailed(true);
    } finally {
      if (pending.current === abort) {
        pending.current = null;
        setLoading(false);
        setRefreshing(false);
      }
      abort.abort();
    }
  }, [api, token, updateUser]);

  useEffect(() => {
    loaded.current = false;
    setWorkers([]);
    setRequests([]);
    setRefreshing(false);
    setLoading(false);
    void refresh();
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh]);

  return { workers, requests, loading, refreshing, failed, refresh, setRequests };
};
