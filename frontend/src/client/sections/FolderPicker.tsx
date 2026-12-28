import { useState } from "react";
import { api } from "../../api/client";
import type { Item } from "../../api/types";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { SearchBox } from "../../components/SearchBox";
import { Text } from "../../components/ui/Text";
import { parentOf } from "../../lib/paths";
import { useLoad } from "../../lib/useLoad";
import "./FolderPicker.css";

interface Props {
  items: Item[]; // that will be moved
  value: string | null;
  onChange: (folder: string | null) => void;
}

/** The folders that these items can go to, with a search. */
export function FolderPicker({ items, value, onChange }: Props) {
  const { data, error } = useLoad("folders", api.folders);
  const [filter, setFilter] = useState("");

  // Leave out the folders that move, everything inside them, and the folder they are all in already.
  const from = new Set(items.map((item) => parentOf(item.path)));
  const possible = (data ?? []).filter(
    (folder) =>
      !(from.size === 1 && from.has(folder)) &&
      !items.some((item) => item.dir && (folder + "/").startsWith(item.path + "/")),
  );
  const shown = possible.filter((folder) => folder.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <>
      {error && <LoadError message={error} />}
      {!data && !error && <Loading />}
      {data && possible.length === 0 && <Text>There is no other folder yet. Create one with New folder first.</Text>}
      {possible.length > 0 && (
        <>
          <SearchBox
            label="Find a folder"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              onChange(null);
            }}
          />
          <fieldset className="folder-list">
            <legend>Folder to move to</legend>
            {shown.map((folder) => (
              <label key={folder}>
                <input type="radio" name="target" checked={value === folder} onChange={() => onChange(folder)} />
                <span>{folder === "/" ? "All files" : folder.slice(1)}</span>
              </label>
            ))}
            {shown.length === 0 && <Text tone="muted">No folder matches.</Text>}
          </fieldset>
        </>
      )}
    </>
  );
}
