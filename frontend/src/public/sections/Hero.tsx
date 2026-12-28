import { Link } from "react-router";
import { ButtonRow } from "../../components/ButtonRow";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { Cupboard } from "./Cupboard";
import "./Hero.css";

/** The first thing people see: what this is, and how to ask for it. */
export function Hero() {
  return (
    <section className="hero">
      <div className="hero-text">
        <Heading as="h1">A private cupboard for your documents</Heading>
        <Text size="l">Keep your Word and PDF documents in one place, and read them in your browser.</Text>
        <ButtonRow>
          <Button tone="accent" size="l" to="/signup">
            Ask for access
          </Button>
        </ButtonRow>
        <Text size="l">
          Already approved? <Link to="/login">Sign in</Link>
        </Text>
      </div>
      <Cupboard />
    </section>
  );
}
