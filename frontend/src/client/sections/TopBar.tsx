import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Form } from "../../components/Form";
import { SearchBox } from "../../components/SearchBox";
import { IconButton } from "../../components/ui/IconButton";
import { SIDEBAR } from "./Sidebar";
import "./TopBar.css";

/** The search, and on phones the button that opens the navigation. */
export function TopBar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const words = pathname === "/search" ? (params.get("q") ?? "") : "";

  const search = (form: HTMLFormElement) => {
    const typed = String(new FormData(form).get("q")).trim();
    if (typed) navigate(`/search?${new URLSearchParams({ q: typed })}`);
  };

  return (
    <header className="topbar">
      <IconButton icon="menu" label="Menu" popoverTarget={SIDEBAR} />
      <Form key={words} role="search" className="top-search" onSubmit={search}>
        <SearchBox name="q" label="Search all files" icon defaultValue={words} />
      </Form>
    </header>
  );
}
