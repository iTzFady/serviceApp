import { getToken, removeToken, setToken } from "@/utility/storage";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type TokenContextValue = {
  token: string | null;
  loading: boolean;
  setToken: (token: string) => Promise<void>;
  removeToken: (expectedToken?: string) => Promise<void>;
};

const TokenContext = createContext<TokenContextValue | null>(null);

export function TokenProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const currentToken = useRef<string | null>(null);
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    getToken()
      .then((savedToken) => {
        if (active) {
          const restoredToken = savedToken?.trim() || null;
          currentToken.current = restoredToken;
          setTokenState(restoredToken);
        }
      })
      .catch(() => {
        // An unavailable secure store should lead to the signed-out screen.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const saveToken = useCallback((newToken: string) => {
    const operation = pending.current.then(async () => {
      const normalizedToken = newToken.trim();
      await setToken(normalizedToken);
      currentToken.current = normalizedToken;
      setTokenState(normalizedToken);
    });
    pending.current = operation.catch(() => {});
    return operation;
  }, []);

  const clearToken = useCallback((expectedToken?: string) => {
    const operation = pending.current.then(async () => {
      if (expectedToken && currentToken.current !== expectedToken) return;
      currentToken.current = null;
      setTokenState(null);
      await removeToken();
    });
    pending.current = operation.catch(() => {});
    return operation;
  }, []);

  return (
    <TokenContext.Provider value={{ token, setToken: saveToken, removeToken: clearToken, loading }}>
      {children}
    </TokenContext.Provider>
  );
}

export function useToken() {
  const context = useContext(TokenContext);
  if (!context) throw new Error("useToken requires TokenProvider.");
  return context;
}
