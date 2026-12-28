import { Link, useLocation, useOutletContext } from "react-router";
import { api } from "../../api/client";
import type { Me } from "../../api/types";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { Text } from "../../components/ui/Text";
import { list } from "../../lib/format";
import { folderFromUrl, nameOf } from "../../lib/paths";
import { useLoad } from "../../lib/useLoad";
import { useTitle } from "../../lib/useTitle";
import { AddButtons } from "../sections/AddButtons";
import { Breadcrumbs } from "../sections/Breadcrumbs";
import { DropZone } from "../sections/DropZone";
import { ItemList } from "../sections/ItemList";
import { Welcome } from "../sections/Welcome";

/** One folder. */
export function FilesPage() {
  const folder = folderFromUrl(useLocation().pathname);
  const me = useOutletContext<Me>();
  const { data, error } = useLoad(folder, () => api.list(folder));
  useTitle(nameOf(folder) || "All files");

  return (
    <>
      {folder === "/" && data && <Welcome me={me} />}
      <Breadcrumbs folder={folder} />
      <AddButtons folder={folder} accept={me.accept} />
      <DropZone folder={folder} />
      {error && (
        <LoadError message={error}>{folder !== "/" && <Link to="/files/">Go to all files</Link>}</LoadError>
      )}
      {!data && !error && <Loading />}
      {data && (
        <ItemList key={folder} id="files" items={data.items} layout="grid">
          <EmptyState title={folder === "/" ? "Nothing pasted in yet" : "This folder is empty"}>
            <Text>Drop files here or choose Upload files. You can add {list(me.accept)} files.</Text>
          </EmptyState>
        </ItemList>
      )}
    </>
  );
}
