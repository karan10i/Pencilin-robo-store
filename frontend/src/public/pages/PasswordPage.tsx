import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { api, ApiError } from "../../api/client";
import { ButtonRow } from "../../components/ButtonRow";
import { ErrorText } from "../../components/ErrorText";
import { Form } from "../../components/Form";
import { PasswordField } from "../../components/PasswordField";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { useRequest } from "../../lib/useRequest";
import { useSession } from "../../stores/session";
import { Split } from "../../components/Split";

/** Opened from the mail, as /password#TOKEN. */
export function PasswordPage() {
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState("");
  const [oldToken, setOldToken] = useState(""); // the token the server refused
  const navigate = useNavigate();
  const { busy, error, run } = useRequest();

  const save = () =>
    run(async () => {
      try {
        await api.choosePassword(token, password);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 410)) throw e;
        setOldToken(token);
        return;
      }
      await useSession.getState().signedIn();
      navigate("/files/", { replace: true });
    });

  if (!token || token === oldToken) return <OldLink />;
  return (
    <Split title="Choose your password" intro={<Text>After this you are signed in and can add your documents.</Text>}>
      <Form onSubmit={save}>
        <PasswordField
          label="New password"
          hint="At least 10 characters. Use one you don't use anywhere else."
          autoComplete="new-password"
          minLength={10}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" tone="accent" wide busy={busy && "Saving…"}>
          Save and open my files
        </Button>
      </Form>
    </Split>
  );
}

function OldLink() {
  return (
    <Split
      announce
      title="This link doesn't work any more"
      intro={<Text>Each link works once, and only for a limited time.</Text>}
    >
      <Text>If your request is approved, we can mail you a new link. Always use the link in the newest mail.</Text>
      <ButtonRow>
        <Button tone="accent" to="/forgot">
          Get a new link
        </Button>
        <Button to="/login">Sign in</Button>
      </ButtonRow>
    </Split>
  );
}
