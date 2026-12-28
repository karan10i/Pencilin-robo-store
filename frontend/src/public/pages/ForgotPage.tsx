import { useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import { ButtonRow } from "../../components/ButtonRow";
import { EmailField } from "../../components/EmailField";
import { ErrorText } from "../../components/ErrorText";
import { Form } from "../../components/Form";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { useRequest } from "../../lib/useRequest";
import { Split } from "../../components/Split";
import { TestInboxLink } from "../../components/TestInboxLink";

export function ForgotPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useRequest();

  const send = () =>
    run(async () => {
      await api.forgotPassword(email.trim());
      setSent(true);
    });

  // The same for every address, so nobody can find out who has an account.
  if (sent) {
    return (
      <Split announce title="Check your inbox" intro={<Text>The link works once, for one hour.</Text>}>
        <TestInboxLink />
        <Text>If there is an approved account for this address, we sent it a link to choose a new password:</Text>
        <Badge as="p" tone="good">
          {email.trim()}
        </Badge>
        <Text>No mail after a few minutes? Look in your spam folder, or check that the address is right.</Text>
        <ButtonRow>
          <Button onClick={() => setSent(false)}>Change the address</Button>
          <Button to="/login">Back to sign in</Button>
        </ButtonRow>
      </Split>
    );
  }

  return (
    <Split title="Forgot your password?" intro={<Text>We mail you a link to choose a new one.</Text>}>
      <Form onSubmit={send}>
        <EmailField value={email} onChange={(e) => setEmail(e.target.value)} />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" tone="accent" wide busy={busy && "Sending…"}>
          Mail me a link
        </Button>
      </Form>
      <Text>
        <Link to="/login">Back to sign in</Link>
      </Text>
    </Split>
  );
}
