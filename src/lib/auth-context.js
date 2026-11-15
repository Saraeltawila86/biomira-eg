import { createContext } from "react";

// Keep provider and consumer identity aligned when Vite refreshes auth code.
// HMR data belongs to this browser module, not to a server-side singleton.
export const AuthContext = import.meta.hot?.data?.authContext ?? createContext(undefined);

if (import.meta.hot?.data) {
  import.meta.hot.data.authContext = AuthContext;
}