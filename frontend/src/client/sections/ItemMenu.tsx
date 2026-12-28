import { api } from "../../api/client";
import type { Item } from "../../api/types";
import { Menu, MenuItem } from "../../components/Menu";

export type Action = "rename" | "move" | "delete";

export interface MenuPlace {
  item: Item;
  box: DOMRect; // of the button that opened the menu
}

interface Props extends MenuPlace {
  openUrl: string;
  onAction: (action: Action) => void;
  onClose: () => void;
}

/** The actions for one item. */
export function ItemMenu({ item, box, openUrl, onAction, onClose }: Props) {
  return (
    <Menu label={`Actions for ${item.name}`} box={box} onClose={onClose}>
      <MenuItem icon={item.kind} to={openUrl} state={{ fromList: true }}>
        Open
      </MenuItem>
      <MenuItem icon="download" href={api.downloadUrl(item)} download>
        {item.dir ? "Download as zip" : "Download"}
      </MenuItem>
      <MenuItem icon="edit" onClick={() => onAction("rename")}>
        Rename
      </MenuItem>
      <MenuItem icon="move" onClick={() => onAction("move")}>
        Move
      </MenuItem>
      <MenuItem icon="trash" onClick={() => onAction("delete")}>
        Delete
      </MenuItem>
    </Menu>
  );
}
