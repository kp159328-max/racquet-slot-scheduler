import { createContext, useContext } from "react";

export type AuthState = { ready: boolean; userId: string | null; email: string | null };

export const signedOut: AuthState = { ready: true, userId: null, email: null };

// Filled by the single auth listener in src/routes/__root.tsx.
export const AuthContext = createContext<AuthState>({ ready: false, userId: null, email: null });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
