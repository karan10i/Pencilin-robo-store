import { useSearchParams } from "react-router";
import { api } from "../../api/client";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { count } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import { useTitle } from "../../lib/useTitle";
import { ItemList } from "../sections/ItemList";

export function SearchPage() {
  const [params] = useSearchParams();
  const words = (params.get("q") ?? "").trim();
  useTitle(words ? `Search: ${words}` : "Search");

  if (words) return <Results key={words} words={words} />;
  return (
    <>
      <Heading as="h1">Search</Heading>
      <EmptyState>
        <Text>Type part of a file or folder name in the search box.</Text>
      </EmptyState>
    </>
  );
}

function Results({ words }: { words: string }) {
  const { data, error } = useLoad(words, () => api.search(words));
  return (
    <>
      <Heading as="h1">Results for “{words}”</Heading>
      {error && <LoadError message={error} />}
      {!data && !error && <Loading />}
      {data && (
        <ItemList id="search" items={data.items} showFolder sort="newest">
          <EmptyState>
            <Text>No file or folder name matches “{words}”.</Text>
            <Text>Check the spelling or try fewer words.</Text>
          </EmptyState>
        </ItemList>
      )}
      {data && data.total > data.items.length && (
        <Text tone="muted">
          These are the newest {data.items.length} of {count(data.total, "result")}. Add a word to narrow it down.
        </Text>
      )}
    </>
  );
}
