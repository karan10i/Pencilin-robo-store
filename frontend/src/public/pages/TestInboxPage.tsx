import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { api } from "../../api/client";
import type { TestMail } from "../../api/types";
import { ErrorText } from "../../components/ErrorText";
import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { message } from "../../lib/message";
import { useTitle } from "../../lib/useTitle";
import { useMe } from "../../stores/session";
import "./TestInboxPage.css";

const EVERY = 5_000;

/** The mails the app would have sent. Only there until sending mails is set up. */
export function TestInboxPage() {
  const me = useMe();
  useTitle("Test inbox · Pikauvent");
  if (me && !me.test_mail) return <Navigate to="/" replace />;
  return (
    <main className="inbox">
      <Heading as="h1">Test inbox</Heading>
      <Text>Mails are not really sent yet. They all arrive here instead. This list refreshes by itself.</Text>
      {me && <Mails />}
    </main>
  );
}

function Mails() {
  const [mails, setMails] = useState<TestMail[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const all = await api.testMails();
        if (!live) return;
        setMails(all.sort((a, b) => b.sent - a.sent));
        setError("");
      } catch (e) {
        if (live) setError(message(e));
      }
    };
    load();
    const timer = setInterval(load, EVERY);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  return (
    <>
      <ErrorText>{error}</ErrorText>
      {mails?.length === 0 && <Text>No mails yet.</Text>}
      {mails?.map((mail) => (
        <Card as="article" key={`${mail.sent} ${mail.to} ${mail.subject}`} padding="l" raised="l">
          <Heading as="h2">{mail.subject}</Heading>
          <Text verbatim>
            To <strong>{mail.to}</strong>, {new Date(mail.sent * 1000).toLocaleString()}
          </Text>
          <Text verbatim>
            <WithLinks text={mail.text} />
          </Text>
        </Card>
      ))}
    </>
  );
}

/** Every link in our mails goes to a page of this site, so it opens here, whatever address the mail has. */
function WithLinks({ text }: { text: string }) {
  return text.split(/(https?:\/\/\S+)/).map((part, i) => {
    const isLink = i % 2 === 1; // split() gives the text and the links in turn
    if (!isLink || !URL.canParse(part)) return part;
    const { pathname, search, hash } = new URL(part);
    return (
      <Link key={i} to={pathname + search + hash}>
        {part}
      </Link>
    );
  });
}
