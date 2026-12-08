import { useEffect, useState } from "react";
import { useApi } from "./useApi";

export function useWorkerProfile(id) {
  const api = useApi();
  const [result, setResult] = useState({ id, worker: null, failure: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult({ id, worker: null, failure: null });
    if (typeof id !== "string" || !id) {
      setResult({ id, worker: null, failure: "missing" });
    } else {
      api.get(`/api/user/profile/${encodeURIComponent(id)}`, { signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) setResult({ id, worker: data, failure: null });
        })
        .catch((error) => {
          if (!controller.signal.aborted) {
            const status = error.response?.status;
            setResult({ id, worker: null, failure: status === 404 || status === 400 ? "missing" : "network" });
          }
        });
    }
    return () => controller.abort();
  }, [api, id, attempt]);

  return {
    worker: result.id === id ? result.worker : null,
    failure: result.id === id ? result.failure : null,
    retry: () => setAttempt((value) => value + 1),
  };
}
