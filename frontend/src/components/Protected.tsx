import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import type { User } from "../lib/api";

type ProtectedProps = { user: User | null; role?: string; children: ReactNode };

export function Protected({ user, role, children }: ProtectedProps) {
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role && user.role !== "ADMIN") return <Navigate to="/account" replace />;
  return children;
}
