import type { ReactElement } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function AdminRoute({ children }: { children: ReactElement }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page"><p>Loading...</p></div>;
  if (!user) return <Navigate to="/signin" replace />;
  if (user.role !== "admin" && user.role !== "moderator") {
    return <Navigate to="/profile" replace state={{ notice: "Admin access required." }} />;
  }
  return children;
}
