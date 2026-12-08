"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { AuthUserDto, MerchantDto } from "@business-expand/shared";
import {
  apiClient,
  clearAuthToken,
  getAuthToken,
  registerDemoFallbackListener,
} from "@/lib/api-client";

interface AuthContextValue {
  user: AuthUserDto | null;
  merchant: MerchantDto | null;
  isLoading: boolean;
  isDemoMode: boolean;
  refreshAuth: () => Promise<void>;
  setMerchant: (merchant: MerchantDto) => void;
  setUser: (user: AuthUserDto) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [merchant, setMerchant] = useState<MerchantDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    registerDemoFallbackListener(() => setIsDemoMode(true));
  }, []);

  const refreshAuth = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setMerchant(null);
      setIsLoading(false);
      router.replace("/login");
      return;
    }

    try {
      const res = await apiClient.getMe();
      setUser(res.data.user);
      setMerchant(res.data.merchant);
      if (res.isDemo) setIsDemoMode(true);
    } catch {
      clearAuthToken();
      setUser(null);
      setMerchant(null);
      router.replace("/login");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    setMerchant(null);
    router.replace("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        merchant,
        isLoading,
        isDemoMode,
        refreshAuth,
        setMerchant,
        setUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
