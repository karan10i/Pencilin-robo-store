import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import type { Item } from "../../api/types";
import { folderUrl } from "../../lib/paths";
import { useStored } from "../../lib/useStored";
import { sorts } from "../sorts";
import { DeleteDialog, MoveDialog, RenameDialog } from "./ItemDialogs";
import { ItemEntry } from "./ItemEntry";
import { ItemMenu, type Action, type MenuPlace } from "./ItemMenu";
import { ItemToolbar, type Layout } from "./ItemToolbar";
import { Preview } from "./Preview";
import "./ItemList.css";

interface Props {
  /** Names the page, to remember its sorting and layout. */
  id: string;
  items: Item[];
  sort?: string;
  layout?: Layout;
  /** Say which folder each file is in, for lists that cover all folders. */
  showFolder?: boolean;
  /** Shown when there are no items. */
  children: ReactNode;
}

/** Files and folders with sorting, selecting, the actions on them, and the preview of the open one. */
export function ItemList({ id, items, sort: firstSort = "name", layout: firstLayout = "list", showFolder, children }: Props) {
  const [params] = useSearchParams();
  const [sort, setSort] = useStored(`sort-${id}`, firstSort);
  const [storedLayout, setLayout] = useStored(`layout-${id}`, firstLayout);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [menu, setMenu] = useState<MenuPlace | null>(null);
  const [dialog, setDialog] = useState<{ action: Action; items: Item[] } | null>(null);

  const layout: Layout = storedLayout === "grid" ? "grid" : "list";
  const { compare } = sorts[sort] ?? sorts.name;
  const sorted = [...items].sort((a, b) => Number(b.dir) - Number(a.dir) || compare(a, b));
  const selected = sorted.filter((item) => ticked.has(item.path));

  const tick = (item: Item) => {
    const next = new Set(ticked);
    if (!next.delete(item.path)) next.add(item.path);
    setTicked(next);
  };

  /** This page's address with a file open on top. */
  const openUrl = (item: Item) => {
    const next = new URLSearchParams(params);
    next.set("open", item.path);
    return `?${next}`;
  };
  const urlOf = (item: Item) => (item.dir ? folderUrl(item.path) : openUrl(item));
  const closeDialog = () => setDialog(null);

  return (
    <>
      {items.length === 0 && children}
      {items.length > 0 && (
        <>
          <ItemToolbar
            all={items.length}
            selected={selected}
            onSelectAll={(on) => setTicked(new Set(on ? items.map((item) => item.path) : []))}
            onMove={() => setDialog({ action: "move", items: selected })}
            onDelete={() => setDialog({ action: "delete", items: selected })}
            sort={sort}
            onSort={setSort}
            layout={layout}
            onLayout={setLayout}
          />
          <ul className={`items ${layout}`}>
            {sorted.map((item) => (
              <ItemEntry
                key={item.path}
                item={item}
                url={urlOf(item)}
                ticked={ticked.has(item.path)}
                onTick={() => tick(item)}
                onMenu={(box) => setMenu({ item, box })}
                showFolder={showFolder}
              />
            ))}
          </ul>
        </>
      )}

      {menu && (
        <ItemMenu
          key={menu.item.path}
          {...menu}
          openUrl={urlOf(menu.item)}
          onAction={(action) => setDialog({ action, items: [menu.item] })}
          onClose={() => setMenu(null)}
        />
      )}
      {dialog?.action === "rename" && <RenameDialog item={dialog.items[0]} onClose={closeDialog} />}
      {dialog?.action === "move" && <MoveDialog items={dialog.items} onClose={closeDialog} />}
      {dialog?.action === "delete" && <DeleteDialog items={dialog.items} onClose={closeDialog} />}

      <Preview path={params.get("open")} files={sorted.filter((item) => !item.dir)} openUrl={openUrl} />
    </>
  );
}
