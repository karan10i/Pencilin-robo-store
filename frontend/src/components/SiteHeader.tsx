import type { ReactNode } from "react";
import { Link } from "react-router";
import "./SiteHeader.css";

/** The bar at the top of the public pages and the dashboard. */
export function SiteHeader({ children }: { children: ReactNode }) {
  return (
    <header className="site-header">
      <Link className="site-name" to="/">
        Pikauvent
      </Link>
      {children}
    </header>
  );
}
