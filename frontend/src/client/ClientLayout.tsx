import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import type { Me } from "../api/types";
import { Masthead } from "./sections/Masthead";
import { Pile } from "./sections/Pile";
import "./ClientLayout.css";

/** What is around every page: a page of the album, on top of the pile of pages below it. */
export function ClientLayout({ me }: { me: Me }) {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="album">
        <Pile />
        <Masthead name={me.name} />
        <main id="main" className="client-main" tabIndex={-1}>
          <Outlet context={me} />
        </main>
      </div>
    </>
  );
}
