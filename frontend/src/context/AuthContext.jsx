import { createContext, useContext, useEffect, useState } from "react";
import { authService } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("ff_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("ff_access_token");
    if (!token) {
      setLoading(false);
      return;
    }
    authService
      .me()
      .then((me) => {
        setUser(me);
        localStorage.setItem("ff_user", JSON.stringify(me));
      })
      .catch(() => {
        localStorage.removeItem("ff_access_token");
        localStorage.removeItem("ff_refresh_token");
        localStorage.removeItem("ff_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const persistSession = (data) => {
    localStorage.setItem("ff_access_token", data.access);
    localStorage.setItem("ff_refresh_token", data.refresh);
    localStorage.setItem("ff_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const login = async (email, password) => {
    const data = await authService.login({ email, password });
    return persistSession(data);
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    return persistSession(data);
  };

  const logout = () => {
    localStorage.removeItem("ff_access_token");
    localStorage.removeItem("ff_refresh_token");
    localStorage.removeItem("ff_user");
    setUser(null);
  };

  const refreshUser = async () => {
    const me = await authService.me();
    setUser(me);
    localStorage.setItem("ff_user", JSON.stringify(me));
    return me;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isFarmer: user?.role === "farmer",
        isAdmin: user?.role === "admin",
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
