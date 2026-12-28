import { Link } from "react-router";
import { api } from "../../api/client";
import type { Item, Me } from "../../api/types";
import { CutLetters } from "../../components/CutLetters";
import { Disc } from "../../components/Disc";
import { FileType } from "../../components/FileType";
import { Metric, MetricRow } from "../../components/Metric";
import { Sticker } from "../../components/Sticker";
import { formatDate, formatSize, typeOf } from "../../lib/format";
import { fileUrl } from "../../lib/paths";
import { useLoad } from "../../lib/useLoad";
import { UsageBar } from "./SpaceMeter";
import "./Welcome.css";

/** Whose album it is, the newest document in its sleeve, and the numbers. */
export function Welcome({ me }: { me: Me }) {
  // The list on the page only knows the first folder, so this asks for all of them.
  const { data } = useLoad("welcome", async () => {
    const [found, folders, usage] = await Promise.all([api.search("", "document"), api.folders(), api.usage()]);
    // The search gives the newest first. The list of folders has the main folder in it.
    return { newest: found.items[0], documents: found.total, folders: folders.length - 1, usage };
  });

  return (
    <section className="welcome" aria-label="Welcome">
      <div className="welcome-name">
        <p>This album belongs to</p>
        <CutLetters text={me.person ?? me.name} />
      </div>
      {data?.newest && <Newest item={data.newest} />}
      {data && (
        <MetricRow>
          <Metric
            tone="cobalt"
            pattern="rays"
            value={data.documents.toLocaleString("en-IN")}
            label={data.documents === 1 ? "document" : "documents"}
          />
          <Metric
            tone="pink"
            pattern="checks"
            value={data.folders.toLocaleString("en-IN")}
            label={data.folders === 1 ? "folder" : "folders"}
          />
          <Metric
            tone="lime"
            pattern="stripes"
            value={formatSize(data.usage.used)}
            label={`of ${formatSize(data.usage.limit)} used`}
            meter={<UsageBar {...data.usage} />}
          />
        </MetricRow>
      )}
      <Sticker shape="star" material="chrome" className="welcome-star" />
    </section>
  );
}

function Newest({ item }: { item: Item }) {
  return (
    <div className="welcome-newest" data-type={typeOf(item.name)}>
      <Disc />
      <div className="welcome-sleeve">
        <p className="welcome-strip">
          <FileType name={item.name} />
          Newest document
        </p>
        <Link to={fileUrl(item.path)} state={{ fromList: true }}>
          {item.name}
        </Link>
        <p className="welcome-date">{formatDate(item.modified)}</p>
      </div>
    </div>
  );
}
