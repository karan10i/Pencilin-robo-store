import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router";
import { Disc } from "../../components/Disc";
import { Icon, type IconName } from "../../components/ui/Icon";
import { features, manyKinds } from "../../features";
import { SpaceMeter } from "./SpaceMeter";
import "./Sidebar.css";

const links: { to: string; icon: IconName; text: string; on?: boolean }[] = [
  { to: "/files/", icon: "folder", text: "All files" },
  { to: "/photos", icon: "photo", text: "Photos", on: features.photos },
  { to: "/notes", icon: "note", text: "Notes", on: features.notes },
  { to: "/audio", icon: "audio", text: "Audio", on: features.audio },
  { to: "/videos", icon: "video", text: "Videos", on: features.videos },
  { to: "/documents", icon: "document", text: "Documents", on: manyKinds },
  { to: "/ask", icon: "ask", text: "Ask", on: features.ask },
  { to: "/plan", icon: "plan", text: "Plan" },
];

/** Its id, for the button that opens it. */
export const SIDEBAR = "sidebar";

/** The navigation. On phones it is a popover behind the menu button, on wide screens it is a part of the masthead. */
export function Sidebar() {
  const { pathname } = useLocation();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.hidePopover();
  }, [pathname]);

  return (
    <aside ref={ref} id={SIDEBAR} className="sidebar" popover="auto">
      <nav aria-label="Main">
        {links
          .filter((link) => link.on !== false)
          .map((link) => (
            <NavLink key={link.to} to={link.to} className="nav-key">
              <Icon name={link.icon} />
              {link.text}
            </NavLink>
          ))}
        <Disc />
      </nav>
      <SpaceMeter />
      <NavLink to="/sign-out" className="nav-key">
        <Icon name="signOut" />
        Sign out
      </NavLink>
    </aside>
  );
}
