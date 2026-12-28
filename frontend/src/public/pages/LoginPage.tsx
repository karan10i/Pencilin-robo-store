import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { api } from "../../api/client";
import { EmailField } from "../../components/EmailField";
import { ErrorText } from "../../components/ErrorText";
import { Form } from "../../components/Form";
import { PasswordField } from "../../components/PasswordField";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { count } from "../../lib/format";
import { useRequest } from "../../lib/useRequest";
import { useMe, useSession } from "../../stores/session";
import { Split } from "../../components/Split";

/**
 * Where to go after signing in. Only a path on this site: "//other.site" and "/\other.site"
 * lead to another site, and browsers ignore tabs and line breaks inside an address.
 */
function safePath(next: string | null): string {
  return next && /^\/(?!\/)[^\\\s]*$/.test(next) ? next : "/files/";
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [params] = useSearchParams();
  const me = useMe();
  const { busy, error, run } = useRequest();

  const signIn = () =>
    run(async () => {
      await api.login(email, password);
      await useSession.getState().signedIn(); // `me` changes, and this page sends them on
    });

  if (me?.role === "admin") return <Navigate to="/admin" replace />;
  if (me?.role === "customer") return <Navigate to={safePath(params.get("next"))} replace />;

  return (
    <Split title="Sign in" intro={<Text>Use the email address your request was approved for.</Text>}>
      <WhySignedOut />
      <Form onSubmit={signIn}>
        <EmailField autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" tone="accent" wide busy={busy && "Signing in…"}>
          Sign in
        </Button>
      </Form>
      <Text>
        <Link to="/forgot">Forgot password?</Link>
      </Text>
      <Text>
        No account yet? <Link to="/signup">Ask for access</Link>
      </Text>
    </Split>
  );
}

function WhySignedOut() {
  const { me, ended } = useSession();
  if (!me || !ended || ended === "left") return null;
  const minutes = Math.round(me.idle_seconds / 60);
  return (
    <Text role="status" weight="bold">
      {ended === "idle"
        ? `You were signed out after ${count(minutes, "minute")} without activity.`
        : "You were signed out. Sign in again to go on."}
    </Text>
  );
}
