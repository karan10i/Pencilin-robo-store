import type { Item } from "../../api/types";
import { ChoiceGroup } from "../../components/ChoiceGroup";
import { Button } from "../../components/ui/Button";
import { Checkbox } from "../../components/ui/Checkbox";
import { Select } from "../../components/ui/Select";
import { sorts } from "../sorts";
import "./ItemToolbar.css";

export type Layout = "list" | "grid";

interface Props {
  all: number; // how many items there are
  selected: Item[];
  onSelectAll: (on: boolean) => void;
  onMove: () => void;
  onDelete: () => void;
  sort: string;
  onSort: (sort: string) => void;
  layout: Layout;
  onLayout: (layout: Layout) => void;
}

/** Above the files: what to do with the selected ones, or else how to show them all. */
export function ItemToolbar(props: Props) {
  const { all, selected, onSelectAll, onMove, onDelete, sort, onSort, layout, onLayout } = props;
  const allSelected = selected.length === all;
  return (
    <div className="list-bar">
      <Checkbox
        label="Select all"
        checked={allSelected}
        partly={selected.length > 0 && !allSelected}
        onChange={() => onSelectAll(!allSelected)}
      />
      {selected.length > 0 ? (
        <>
          <span role="status">{selected.length} selected</span>
          <Button icon="move" onClick={onMove}>
            Move
          </Button>
          <Button icon="trash" onClick={onDelete}>
            Delete
          </Button>
        </>
      ) : (
        <>
          <Select
            variant="quiet"
            aria-label="Sort by"
            value={sort}
            onChange={onSort}
            options={Object.entries(sorts).map(([value, { label }]) => ({ value, label }))}
          />
          <ChoiceGroup
            label="Layout"
            value={layout}
            onChange={onLayout}
            choices={[
              { value: "list", label: "List", icon: "list" },
              { value: "grid", label: "Grid", icon: "grid" },
            ]}
          />
        </>
      )}
    </div>
  );
}
