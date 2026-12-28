import { Link } from "react-router";
import { Heading } from "../../components/ui/Heading";
import { folderUrl } from "../../lib/paths";
import "./Breadcrumbs.css";

/** The folders above this one, and the name of this one as the title of the page. */
export function Breadcrumbs({ folder }: { folder: string }) {
  const names = folder.split("/").filter(Boolean);
  const steps = [
    { name: "All files", path: "/" },
    ...names.map((name, i) => ({ name, path: "/" + names.slice(0, i + 1).join("/") })),
  ];
  const here = steps.pop()!;
  return (
    <nav aria-label="Folder">
      <ol className="breadcrumbs">
        {steps.map((step) => (
          <li key={step.path}>
            <Link to={folderUrl(step.path)}>{step.name}</Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li>
          <Heading as="h1" aria-current="page">
            {here.name}
          </Heading>
        </li>
      </ol>
    </nav>
  );
}
