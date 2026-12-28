import { useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import { ButtonRow } from "../../components/ButtonRow";
import { EmailField } from "../../components/EmailField";
import { ErrorText } from "../../components/ErrorText";
import { Field } from "../../components/Field";
import { Form } from "../../components/Form";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { TextArea } from "../../components/ui/TextArea";
import { TextInput } from "../../components/ui/TextInput";
import { useRequest } from "../../lib/useRequest";
import { Split } from "../../components/Split";
import { TestInboxLink } from "../../components/TestInboxLink";

const MAX_USE_CASE = 1000;

export function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [useCase, setUseCase] = useState("");
  const [sent, setSent] = useState(0); // how many mails we sent to this address
  const { busy, error, run } = useRequest();

  const send = () =>
    run(async () => {
      await api.signUp(name, email.trim(), useCase);
      setSent((n) => n + 1);
    });

  if (sent > 0) {
    return (
      <Split
        announce
        title="Check your inbox"
        intro={<Text>Your request reaches us only after you open the link in the mail.</Text>}
      >
        <TestInboxLink />
        <Text>We sent a mail to</Text>
        <Badge as="p" tone="good">
          {email.trim()}
        </Badge>
        <Text>Open the link in it to confirm your email. The link works for one day.</Text>
        <Text>No mail after a few minutes? Look in your spam folder, or check that the address is right.</Text>
        <Text role="status" weight="bold">
          {sent > 1 && !busy && !error && "We sent the mail again."}
        </Text>
        <ErrorText>{error}</ErrorText>
        <ButtonRow>
          <Button busy={busy && "Sending…"} onClick={send}>
            Send again
          </Button>
          <Button disabled={busy} onClick={() => setSent(0)}>
            Change the address
          </Button>
        </ButtonRow>
      </Split>
    );
  }

  return (
    <Split
      title="Ask for access"
      intro={
        <>
          <Text>Our space is limited, so we read every request ourselves.</Text>
          <Text>After you send this, we mail you a link to confirm your email.</Text>
        </>
      }
    >
      <Form onSubmit={send}>
        <Field label="Your name">
          {(control) => (
            <TextInput
              {...control}
              required
              autoComplete="name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <EmailField value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="What do you want to use it for?" hint={`${useCase.length} of ${MAX_USE_CASE} characters`}>
          {(control) => (
            <TextArea
              {...control}
              required
              rows={5}
              maxLength={MAX_USE_CASE}
              value={useCase}
              onChange={(e) => setUseCase(e.target.value)}
            />
          )}
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" tone="accent" wide busy={busy && "Sending…"}>
          Send my request
        </Button>
      </Form>
      <Text>
        Already approved? <Link to="/login">Sign in</Link>
      </Text>
    </Split>
  );
}
