import { Link } from "react-router";
import type { Item } from "../../api/types";
import { Disc } from "../../components/Disc";
import { FileType } from "../../components/FileType";
import { Checkbox } from "../../components/ui/Checkbox";
import { IconButton } from "../../components/ui/IconButton";
import { classes } from "../../components/ui/props";
import { Text } from "../../components/ui/Text";
import { formatDate, formatSize, typeOf } from "../../lib/format";
import { parentOf } from "../../lib/paths";
import "./ItemGrid.css";

interface Props {
  item: Item;
  /** The page of the folder, or this page with the file open on top. */
  url: string;
  ticked: boolean;
  onTick: () => void;
  onMenu: (box: DOMRect) => void;
  /** Say which folder it is in. */
  showFolder?: boolean;
}

/** One document or folder: a disc in a paper sleeve, or a sewn pocket with a disc and papers in it. */
export function ItemEntry({ item, url, ticked, onTick, onMenu, showFolder }: Props) {
  return (
    <li
      data-path={item.path} /* Opening.tsx looks for it */
      data-type={item.dir ? undefined : typeOf(item.name)}
      className={classes(item.dir ? "folder" : "sleeve", ticked && "ticked")}
    >
      {item.dir ? <Pocket /> : <Sleeve name={item.name} />}
      <Checkbox label={`Select ${item.name}`} checked={ticked} onChange={onTick} />
      <div className="item-text">
        <Link to={url} state={item.dir ? undefined : { fromList: true }}>
          {item.name}
        </Link>
        {showFolder && (
          <Text as="span" size="s" tone="muted" verbatim className="item-folder">
            in {parentOf(item.path).slice(1) || "All files"}
          </Text>
        )}
      </div>
      {!item.dir && (
        <Text as="span" size="s" tone="muted" className="item-size">
          {formatSize(item.size)}
        </Text>
      )}
      <Text as="span" size="s" tone="muted" className="item-date">
        {formatDate(item.modified)}
      </Text>
      <IconButton
        icon="more"
        label={`Actions for ${item.name}`}
        className="item-more"
        onClick={(e) => onMenu(e.currentTarget.getBoundingClientRect())}
      />
    </li>
  );
}

/** The paper itself is drawn by the CSS. The torn strip says what kind of document it is. */
function Sleeve({ name }: { name: string }) {
  return (
    <div className="picture">
      <Disc />
      <span className="strip">
        <FileType name={name} />
      </span>
    </div>
  );
}

function Pocket() {
  return (
    <div className="picture" aria-hidden="true">
      <span className="paper" />
      <Disc />
      <span className="paper" />
      <span className="pocket" />
    </div>
  );
}
