import { useRef, useState } from "react";
import { api } from "../../api/client";
import type { Item } from "../../api/types";
import { ButtonRow } from "../../components/ButtonRow";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Dialog } from "../../components/Dialog";
import { ErrorText } from "../../components/ErrorText";
import { Field } from "../../components/Field";
import { Form } from "../../components/Form";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { TextInput } from "../../components/ui/TextInput";
import { count } from "../../lib/format";
import { message } from "../../lib/message";
import { join, nameOf, nameProblem, parentOf, splitName } from "../../lib/paths";
import { filesChanged } from "../../lib/useLoad";
import { useDocuments } from "../../stores/documents";
import { FolderPicker } from "./FolderPicker";

export function NewFolderDialog({ folder, onClose }: { folder: string; onClose: () => void }) {
  return (
    <NameDialog
      title="New folder"
      button="Create"
      name=""
      onSave={(name) => api.makeFolder(join(folder, name))}
      onClose={onClose}
    />
  );
}

export function RenameDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  return (
    <NameDialog
      title={item.dir ? "Rename folder" : "Rename file"}
      button="Rename"
      name={item.name}
      selectTo={item.dir ? item.name.length : splitName(item.name)[0].length}
      onSave={async (name) => {
        if (name === item.name) return;
        await api.move(item.path, join(parentOf(item.path), name));
        forget(item.path);
      }}
      onClose={onClose}
    />
  );
}

export function MoveDialog({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const [target, setTarget] = useState<string | null>(null);
  const work = useWork(onClose);

  const move = () => {
    if (!target) return;
    const moving = items.filter((item) => parentOf(item.path) !== target);
    work.runAll(moving, async (item) => {
      await api.move(item.path, join(target, item.name));
      forget(item.path);
    });
  };

  return (
    <Dialog title={`Move ${describe(items)}`} onClose={work.busy ? undefined : onClose}>
      <Form onSubmit={move}>
        <FolderPicker items={items} value={target} onChange={setTarget} />
        <ErrorText>{work.error}</ErrorText>
        <ButtonRow>
          <Button onClick={onClose} disabled={work.busy}>
            Cancel
          </Button>
          <Button type="submit" tone="accent" disabled={!target} busy={work.busy && "Moving…"}>
            Move
          </Button>
        </ButtonRow>
      </Form>
    </Dialog>
  );
}

export function DeleteDialog({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const work = useWork(onClose);
  const folders = items.some((item) => item.dir);

  const remove = () =>
    work.runAll(items, async (item) => {
      await api.remove(item.path);
      forget(item.path);
    });

  return (
    <ConfirmDialog
      title={`Delete ${describe(items)}?`}
      confirm="Delete"
      tone="danger"
      busy={work.busy && "Deleting…"}
      error={work.error}
      onConfirm={remove}
      onClose={onClose}
    >
      <Text>{folders && "Everything inside a folder is deleted too. "}This can't be undone.</Text>
    </ConfirmDialog>
  );
}

const forget = (path: string) => useDocuments.getState().forget(path);

const describe = (items: Item[]) => (items.length === 1 ? `“${items[0].name}”` : count(items.length, "item"));

interface NameProps {
  title: string;
  button: string;
  name: string;
  /** How many letters to select at first, so typing keeps the extension. */
  selectTo?: number;
  onSave: (name: string) => Promise<unknown>;
  onClose: () => void;
}

function NameDialog({ title, button, name: firstName, selectTo = 0, onSave, onClose }: NameProps) {
  const [name, setName] = useState(firstName);
  const work = useWork(onClose);

  const save = () => {
    const typed = name.trim();
    const problem = nameProblem(typed);
    if (problem) work.setError(problem);
    else work.run(() => onSave(typed));
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <Form onSubmit={save}>
        <Field label="Name">
          {(control) => (
            <TextInput
              {...control}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.target.setSelectionRange(0, selectTo)}
              autoComplete="off"
            />
          )}
        </Field>
        <ErrorText>{work.error}</ErrorText>
        <ButtonRow>
          <Button onClick={onClose} disabled={work.busy}>
            Cancel
          </Button>
          <Button type="submit" tone="accent" disabled={work.busy}>
            {button}
          </Button>
        </ButtonRow>
      </Form>
    </Dialog>
  );
}

/** Runs a change, refreshes the lists, then closes the dialog or shows what went wrong. */
function useWork(onDone: () => void) {
  const done = useRef(new Set<string>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await task();
      onDone();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
    filesChanged();
  };

  /** Does the same to each item. One that fails doesn't stop the rest. */
  const runAll = (items: Item[], task: (item: Item) => Promise<unknown>) =>
    run(async () => {
      const failed: string[] = [];
      for (const item of items) {
        if (done.current.has(item.path)) continue; // trying again after some failed
        try {
          await task(item);
          done.current.add(item.path);
        } catch (e) {
          failed.push(`${nameOf(item.path)}: ${message(e)}`);
        }
      }
      if (failed.length > 0) throw new Error(failed.join("\n"));
    });

  return { busy, error, setError, run, runAll };
}
