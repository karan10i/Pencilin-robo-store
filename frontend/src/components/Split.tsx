import { useEffect, useRef, type ReactNode } from "react";
import { Card } from "./ui/Card";
import { Heading } from "./ui/Heading";
import { useTitle } from "../lib/useTitle";
import "./Split.css";

interface Props {
  title: string;
  /** Below the title. */
  intro?: ReactNode;
  /** For a state that replaces a form: moves the focus, so screen readers read the new title. */
  announce?: boolean;
  /** What is on the card. */
  children?: ReactNode;
}

/** A page with a headline on one side and a white card on the other. */
export function Split({ title, intro, announce, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useTitle(`${title} · Pikauvent`);
  useEffect(() => {
    if (announce) heading.current?.focus();
  }, [announce, title]);

  return (
    <main className="split tone-info">
      <div className="split-intro">
        <Heading as="h1" ref={heading} tabIndex={-1}>
          {title}
        </Heading>
        {intro}
      </div>
      {children && (
        <Card padding="l" raised="l" className="split-card">
          {children}
        </Card>
      )}
    </main>
  );
}
