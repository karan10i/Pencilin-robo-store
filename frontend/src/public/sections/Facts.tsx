import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import "./Facts.css";

/** What people get, in three blocks beside each other. */
export function Facts() {
  return (
    <section className="facts" aria-label="What you get">
      <Card tone="info">
        <Heading as="h2" className="huge">
          4 GB
        </Heading>
        <Text>Space for each person we approve.</Text>
      </Card>
      <Card>
        <Heading as="h2">Word and PDF</Heading>
        <Text>Add .pdf, .doc and .docx files. Open them here to read them.</Text>
      </Card>
      <Card tone="warn">
        <Heading as="h2">Encrypted on the disk</Heading>
        <Text>
          Your files are stored encrypted on the server's disk. The server unlocks a file to show it to you.
        </Text>
      </Card>
    </section>
  );
}
