import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { api, ApiError } from "../../api/client";
import { ButtonRow } from "../../components/ButtonRow";
import { ErrorText } from "../../components/ErrorText";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { message } from "../../lib/message";
import { Split } from "../../components/Split";
import "./ConfirmPage.css";

type State = { step: "working" } | { step: "done"; email: string } | { step: "old" } | { step: "failed"; why: string };

/** Opened from the mail, as /confirm#TOKEN. */
export function ConfirmPage() {
  const token = useLocation().hash.slice(1);
  const [state, setState] = useState<State>({ step: "working" });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let current = true;
    const show = (next: State) => current && setState(next);
    show({ step: "working" });
    if (!token) show({ step: "old" });
    else {
      api.confirmEmail(token).then(
        ({ email }) => show({ step: "done", email }),
        (e) => {
          const old = e instanceof ApiError && (e.status === 410 || e.status === 422);
          show(old ? { step: "old" } : { step: "failed", why: message(e) });
        },
      );
    }
    return () => {
      current = false;
    };
  }, [token, tries]);

  switch (state.step) {
    case "working":
      return (
        <Split title="Confirming your email">
          <Text role="status">One moment…</Text>
        </Split>
      );
    case "done":
      return <Confirmed email={state.email} />;
    case "old":
      return <OldLink />;
    case "failed":
      return (
        <Split announce title="We couldn't confirm your email">
          <ErrorText alert={false}>{state.why}</ErrorText>
          <ButtonRow>
            <Button tone="accent" onClick={() => setTries(tries + 1)}>
              Try again
            </Button>
          </ButtonRow>
        </Split>
      );
  }
}

function Confirmed({ email }: { email: string }) {
  return (
    <Split announce title="We have your request" intro={<Text>Your email is confirmed. You can close this page.</Text>}>
      <Heading as="h2">What comes next</Heading>
      <ul className="next-steps">
        <li>We read your request.</li>
        <li>If we approve it, we mail you a link to choose your password.</li>
        <li>If there is no space right now, we put you on the waiting list and mail you about it.</li>
      </ul>
      <Text>Our mails go to</Text>
      <Badge as="p" tone="good">
        {email}
      </Badge>
    </Split>
  );
}

function OldLink() {
  return (
    <Split announce title="This link doesn't work any more" intro={<Text>A link in our mail works for one day.</Text>}>
      <Text>Send your request again and we mail you a new link. Always use the link in the newest mail.</Text>
      <ButtonRow>
        <Button tone="accent" to="/signup">
          Send my request again
        </Button>
      </ButtonRow>
    </Split>
  );
}
