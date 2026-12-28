import { useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { Answer } from "../../api/types";
import { ErrorText } from "../../components/ErrorText";
import { Form } from "../../components/Form";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Icon } from "../../components/ui/Icon";
import { Text } from "../../components/ui/Text";
import { TextInput } from "../../components/ui/TextInput";
import { fileUrl, folderUrl } from "../../lib/paths";
import { useRequest } from "../../lib/useRequest";
import { useTitle } from "../../lib/useTitle";
import "./AskPage.css";

interface Entry {
  question: string;
  answer: Answer;
}

export function AskPage() {
  const [question, setQuestion] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]); // newest first
  const { busy, error, run } = useRequest();
  useTitle("Ask");

  const ask = () => {
    const asked = question.trim();
    if (!asked || busy) return;
    run(async () => {
      const answer = await api.ask(asked);
      setEntries((all) => [{ question: asked, answer }, ...all]);
      setQuestion("");
    });
  };

  return (
    <div className="ask">
      <Heading as="h1">Ask</Heading>
      <Text tone="muted">Answers are sample text until the AI is connected.</Text>
      <Form className="ask-form" onSubmit={ask}>
        <TextInput
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={2000}
          placeholder="Ask about your files"
          aria-label="Your question"
        />
        <Button type="submit" tone="accent" disabled={busy || !question.trim()}>
          Ask
        </Button>
      </Form>
      <div aria-live="polite">
        {busy && <Text tone="muted">Looking through your files…</Text>}
        <ErrorText alert={false}>{error}</ErrorText>
        {entries.map((entry, i) => (
          <AnswerCard key={entries.length - i} {...entry} />
        ))}
      </div>
    </div>
  );
}

function AnswerCard({ question, answer }: Entry) {
  return (
    <article className="answer">
      <Heading as="h2">{question}</Heading>
      <Text verbatim>{answer.text}</Text>
      {answer.sources.length > 0 && (
        <ul aria-label="Source files">
          {answer.sources.map((item) => (
            <li key={item.path}>
              <Link to={item.dir ? folderUrl(item.path) : fileUrl(item.path)}>
                <Icon name={item.kind} /> {item.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
