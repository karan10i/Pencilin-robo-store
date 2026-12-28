import { ButtonRow } from "../../components/ButtonRow";
import { Dialog } from "../../components/Dialog";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { count } from "../../lib/format";
import { nameOf } from "../../lib/paths";

export type Choice = "replace" | "rename" | "skip" | "cancel";

export interface Question {
  /** The paths that already have a file. */
  taken: string[];
  /** How many files were chosen. */
  total: number;
  answer: (choice: Choice) => void;
}

/** Asks what to do with files that are already there. */
export function ConflictDialog({ taken, total, answer }: Question) {
  const one = taken.length === 1;
  return (
    <Dialog
      title={one ? "A file with this name is already here" : `${count(taken.length, "file")} are already here`}
      onClose={() => answer("cancel")}
    >
      <Text as="ul" tone="muted">
        {taken.slice(0, 5).map((path) => (
          <li key={path}>{nameOf(path)}</li>
        ))}
        {taken.length > 5 && <li>and {taken.length - 5} more</li>}
      </Text>
      <Text>
        Replacing deletes the version you have now. Keep both adds a number to the new name.
        {total > taken.length && ` The other ${count(total - taken.length, "file")} will be uploaded either way.`}
      </Text>
      <ButtonRow>
        <Button onClick={() => answer("cancel")}>Cancel</Button>
        <Button onClick={() => answer("skip")}>Skip</Button>
        <Button onClick={() => answer("replace")}>Replace</Button>
        <Button tone="accent" onClick={() => answer("rename")}>
          Keep both
        </Button>
      </ButtonRow>
    </Dialog>
  );
}
