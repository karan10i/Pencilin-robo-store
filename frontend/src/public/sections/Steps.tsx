import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import "./Steps.css";

const steps = [
  { title: "Ask", text: "Tell us your name, your email and what you want to use it for. Then confirm your email." },
  {
    title: "We decide",
    text: "We read every request ourselves. If there is no space right now, you go on the waiting list.",
  },
  { title: "Move in", text: "Once approved, you get a mail with a link. Choose a password, then add your documents." },
];

/** How to get access: three files in a row, each with its number on the tab. */
export function Steps() {
  return (
    <section className="steps">
      <Heading as="h2" size="l">
        How you get in
      </Heading>
      <ol>
        {steps.map(({ title, text }) => (
          <li key={title}>
            <Card tone="warn" raised="m">
              <Heading as="h3">{title}</Heading>
              <Text>{text}</Text>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}
