import { Navigate, useLocation } from "react-router";
import type { Me } from "../api/types";
import { useSession } from "../stores/session";

/** For a page that isn't for this person: sends them to their own pages, or to sign in and then back here. */
export function GoElsewhere({ me }: { me: Me }) {
  const { pathname, search } = useLocation();
  const left = useSession((s) => s.ended === "left") || pathname === "/sign-out";

  if (me.role === "admin") return <Navigate to="/admin" replace />;
  if (me.role === "customer") return <Navigate to="/files/" replace />;
  if (left) return <Navigate to="/" replace />;
  return <Navigate to={`/login?${new URLSearchParams({ next: pathname + search })}`} replace />;
}
