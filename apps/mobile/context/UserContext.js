import { useToken } from "@/context/TokenContext";
import { useApi } from "@/hooks/useApi";
import { createContext, useContext, useEffect, useState } from "react";

const UserContext = createContext(null);

export function UserProvider({ children }) {
  const { token } = useToken();
  const api = useApi();
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }

    const controller = new AbortController();
    api.get("/api/user/me", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setUser(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [api, token]);

  return (
    <UserContext.Provider value={{ user, updateUser: setUser }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
