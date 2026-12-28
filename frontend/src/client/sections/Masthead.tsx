import { CutLetters } from "../../components/CutLetters";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import "./Masthead.css";

/**
 * The cobalt strip across the top of every page: the name, the navigation, the search and the used space.
 * On wide screens the CSS puts the parts of the sidebar into it. On phones that is a popover.
 */
export function Masthead({ name }: { name: string }) {
  return (
    <div className="masthead">
      <CutLetters text={name} />
      <Sidebar />
      <TopBar />
    </div>
  );
}
