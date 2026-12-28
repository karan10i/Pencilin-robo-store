import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import "./Closing.css";

/** Asks once more, at the end of the landing page. */
export function Closing() {
  return (
    <section className="closing">
      <div>
        <Heading as="h2" size="l">
          Space is limited, so access is by request
        </Heading>
        <Text>Tell us what you want to keep here.</Text>
      </div>
      <Button size="l" to="/signup">
        Ask for access
      </Button>
    </section>
  );
}
