import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { User, setAuthToken } from "../lib/api";

type AuthCtx = {
  isLoading: boolean;
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  login: (user: User, token: string) => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  isLoading: true,
  isAuthenticated: false,
  user: null,
  token: null,
  login: async () => {},
  logout: async () => {},
});

const KEY_TOKEN = "neuroshield_token";
const KEY_USER = "neuroshield_user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUser] = await AsyncStorage.multiGet([
          KEY_TOKEN,
          KEY_USER,
        ]);

        if (savedToken[1] && savedUser[1]) {
          setToken(savedToken[1]);
          setUser(JSON.parse(savedUser[1]));
          setAuthToken(savedToken[1]);
        }
      } catch {}
      setIsLoading(false);
    })();
  }, []);

  const login = async (u: User, t: string) => {
    await AsyncStorage.multiSet([
      [KEY_TOKEN, t],
      [KEY_USER, JSON.stringify(u)],
    ]);
    setUser(u);
    setToken(t);
    setAuthToken(t);
  };

  const logout = async () => {
    await AsyncStorage.multiRemove([KEY_TOKEN, KEY_USER]);
    setUser(null);
    setToken(null);
    setAuthToken(null);
  };

  return (
    <Ctx.Provider
      value={{
        isLoading,
        isAuthenticated: !!token && !!user,
        user,
        token,
        login,
        logout,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
