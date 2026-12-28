import { Link } from "react-router";
import { api } from "../../api/client";
import { Meter } from "../../components/ui/Meter";
import type { Tone } from "../../components/ui/props";
import { formatSize } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import "./SpaceMeter.css";

/** The used space, beside the navigation. It leads to the plan page. */
export function SpaceMeter() {
  const { data } = useLoad("usage", api.usage);
  if (!data) return <div className="space-meter" />;
  return (
    <Link to="/plan" className="space-meter">
      <UsageBar used={data.used} limit={data.limit} />
      <span>
        {formatSize(data.used)} of {formatSize(data.limit)} used
      </span>
    </Link>
  );
}

/** Changes its colour when the space runs out. */
export function UsageBar({ used, limit }: { used: number; limit: number }) {
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 100;
  const tone: Tone = percent >= 98 ? "danger" : percent >= 85 ? "warn" : "accent";
  return <Meter label="Space used" value={percent} tone={tone} />;
}
