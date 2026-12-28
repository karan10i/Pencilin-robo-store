import { Outlet, ScrollRestoration } from "react-router";
import { SiteHeader } from "../components/SiteHeader";
import { Button } from "../components/ui/Button";
import { useMe } from "../stores/session";
import { SiteFooter } from "./sections/SiteFooter";

/** The header and footer around every public page. */
export function PublicLayout() {
  const role = useMe()?.role ?? null; // until it is known, the header offers "Sign in"
  return (
    <div className="brutal">
      <SiteHeader>
        <nav aria-label="Main">
          {role === "admin" && <Button to="/admin">Dashboard</Button>}
          {role === "customer" && <Button to="/files/">Open my files</Button>}
          {role === null && <Button to="/login">Sign in</Button>}
        </nav>
      </SiteHeader>
      <Outlet />
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}
