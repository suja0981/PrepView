import { createContext, useContext, type ReactNode } from "react";
import { useCurrentUser } from "@/hooks/useAuth";
import type { User } from "@/types/auth";

type AuthContextType = {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  refetchUser: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, refetch } = useCurrentUser();

  return (
    <AuthContext.Provider
      value={{
        user: data?.data ?? null,
        isAuthenticated: Boolean(data?.data),
        isLoading,
        refetchUser: refetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuthContext must be used inside AuthProvider");
  }

  return context;
}
