import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorText } from "../../components/ErrorText";
import { Form } from "../../components/Form";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { TextArea } from "../../components/ui/TextArea";
import { TextInput } from "../../components/ui/TextInput";
import { useTitle } from "../../lib/useTitle";
import { useNote } from "../useNote";
import "./NotePage.css";

/** Writes a new note (/note?in=<folder>) or edits a text file (/note?path=<file>). */
export function NotePage() {
  const note = useNote();
  const { state, dirty, leaving } = note;
  useTitle(note.title || "New note");

  if (!note.loaded) {
    return note.loadError ? <LoadError message={note.loadError} onRetry={note.loadAgain} /> : <Loading />;
  }
  return (
    <Form className="note" onSubmit={note.save}>
      <div className="note-top">
        <Heading as="h1">{note.isNew ? "New note" : "Edit note"}</Heading>
        <Text as="span" tone="muted" role="status">
          {state === "saving" ? "Saving…" : dirty ? "Not saved" : state === "saved" ? "Saved" : ""}
        </Text>
        <Button onClick={note.close}>Close</Button>
        <Button type="submit" tone="accent" disabled={state === "saving" || !dirty}>
          Save
        </Button>
      </div>
      <ErrorText>{note.error}</ErrorText>
      <TextInput
        className="note-title"
        aria-label="Title"
        placeholder="Title"
        value={note.title}
        onChange={(e) => note.setTitle(e.target.value)}
        autoFocus={note.isNew}
      />
      <TextArea
        aria-label="Text"
        placeholder="Write here"
        value={note.text}
        onChange={(e) => note.setText(e.target.value)}
      />

      {leaving && (
        <ConfirmDialog
          title="Leave without saving?"
          cancel="Keep editing"
          confirm="Discard changes"
          tone="danger"
          onConfirm={() => leaving.proceed()}
          onClose={() => leaving.reset()}
        >
          <Text>The changes to this note are not saved yet.</Text>
        </ConfirmDialog>
      )}
    </Form>
  );
}
