import { Link } from "react-router";
import { api } from "../../api/client";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { count } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import { useTitle } from "../../lib/useTitle";
import { ItemList } from "../sections/ItemList";
import "./KindPage.css";

const pages = {
  photo: { title: "Photos", empty: "You have no photos yet. Photos you upload to any folder show up here." },
  note: { title: "Notes", empty: "You have no notes yet. Notes from any folder show up here." },
  audio: { title: "Audio", empty: "You have no audio yet. Recordings and music from any folder show up here." },
  video: { title: "Videos", empty: "You have no videos yet. Videos you upload to any folder show up here." },
  document: { title: "Documents", empty: "You have no documents yet. PDF and Word files show up here." },
};

/** All files of one kind, whatever folder they are in. */
export function KindPage({ kind }: { kind: keyof typeof pages }) {
  const { title, empty } = pages[kind];
  const { data, error } = useLoad(kind, () => api.search("", kind));
  useTitle(title);

  return (
    <>
      <div className="kind-heading">
        <Heading as="h1">{title}</Heading>
        {kind === "note" && (
          <Button tone="accent" to="/note">
            New note
          </Button>
        )}
      </div>
      {error && <LoadError message={error} />}
      {!data && !error && <Loading />}
      {data && (
        <ItemList id={kind} items={data.items} showFolder sort="newest" layout={kind === "photo" ? "grid" : "list"}>
          <EmptyState>
            <Text>{empty}</Text>
            <Link to="/files/">Go to all files</Link>
          </EmptyState>
        </ItemList>
      )}
      {data && data.total > data.items.length && (
        <Text tone="muted">
          These are the newest {data.items.length} of {count(data.total, "file")}. Use the search to find older ones.
        </Text>
      )}
    </>
  );
}
