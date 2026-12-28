import { Link } from "react-router";
import { Text } from "./ui/Text";
import { useMe } from "../stores/session";

/** Shown wherever a mail is mentioned, until mails are really sent. */
export function TestInboxLink() {
  const me = useMe();
  if (!me?.test_mail) return null;
  return (
    <Text className="test-inbox-link">
      Mails are not really sent yet. <Link to="/test-inbox">Open the test inbox</Link>
    </Text>
  );
}
