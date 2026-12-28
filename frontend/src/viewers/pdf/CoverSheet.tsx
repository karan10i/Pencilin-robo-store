import type { Item } from "../../api/types";
import { Field } from "../../components/Field";
import { FileType } from "../../components/FileType";
import { Form } from "../../components/Form";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { TextInput } from "../../components/ui/TextInput";
import { typeOf } from "../../lib/format";
import type { PdfState } from "./usePdf";
import "./CoverSheet.css";

/** The first page of the reader until the document is there, or if it can't be shown. */
export function CoverSheet({ item, state, onSent }: { item: Item; state: PdfState; onSent: () => void }) {
  const isPdf = typeOf(item.name) === "PDF";
  return (
    <div className="v-sheet">
      <FileType name={item.name} />
      <Heading as="h3" size="l">
        {item.name}
      </Heading>
      {state.step === "loading" && (
        <div role="status">
          <Text>{isPdf ? "Opening your document…" : "Getting the pages ready…"}</Text>
          {state.percent !== undefined && <progress max={100} value={state.percent} aria-label="Downloaded" />}
          {!isPdf && (
            <Text tone="muted" className="v-later">
              The first time takes a little longer. After that it opens right away.
            </Text>
          )}
        </div>
      )}
      {state.step === "error" && <Text role="alert">{state.message}</Text>}
      {state.step === "password" && (
        <PasswordForm
          wrong={state.wrong}
          onSend={(password) => {
            onSent();
            state.send(password);
          }}
        />
      )}
    </div>
  );
}

function PasswordForm({ wrong, onSend }: { wrong: boolean; onSend: (password: string) => void }) {
  function send(form: HTMLFormElement) {
    const password = new FormData(form).get("password") as string;
    if (password) onSend(password);
  }

  return (
    <Form onSubmit={send}>
      <Field
        label="This document is protected. Enter its password to open it."
        error={wrong ? "That password is not right. Try again." : undefined}
      >
        {(control) => (
          <div className="v-password">
            <TextInput {...control} name="password" type="password" autoComplete="off" autoFocus />
            <Button type="submit" tone="accent">
              Open
            </Button>
          </div>
        )}
      </Field>
    </Form>
  );
}
