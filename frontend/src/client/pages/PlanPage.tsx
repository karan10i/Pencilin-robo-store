import { api } from "../../api/client";
import type { Account, Usage } from "../../api/types";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { Metric } from "../../components/Metric";
import { Notice } from "../../components/Notice";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { formatSize } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";
import { useTitle } from "../../lib/useTitle";
import { UsageBar } from "../sections/SpaceMeter";
import "./PlanPage.css";

const formatDay = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export function PlanPage() {
  const { data, error } = useLoad("plan", async () => {
    const [account, usage] = await Promise.all([api.account(), api.usage()]);
    return { account, usage };
  });
  useTitle("Plan");

  return (
    <>
      <Heading as="h1">Plan</Heading>
      {error && <LoadError message={error} />}
      {!data && !error && <Loading />}
      {data && (
        <div className="plan">
          {data.account.status === "frozen" && (
            <Notice tone="warn">
              Your plan has ended. You can open and download your files, but not add new ones.
            </Notice>
          )}
          <Space {...data.usage} />
          <YourPlan {...data.account} />
          <PlanSizes {...data.account} />
        </div>
      )}
    </>
  );
}

function Space({ used, limit }: Usage) {
  return (
    <Metric
      size="l"
      tone="lime"
      pattern="stripes"
      label="Space"
      value={`${formatSize(used)} of ${formatSize(limit)} used`}
      meter={<UsageBar used={used} limit={limit} />}
      note={`${formatSize(Math.max(0, limit - used))} free`}
    />
  );
}

function YourPlan({ plan_gb, renews_on }: Account) {
  return (
    <Metric
      size="l"
      tone="pink"
      pattern="checks"
      label="Your plan"
      value={`${plan_gb} GB`}
      note={renews_on ? `Renews on ${formatDay(renews_on)}` : "No renewal date yet"}
    />
  );
}

function PlanSizes({ plans, plan_gb }: Account) {
  return (
    <Card as="section" raised="m" strip>
      <Heading as="h2">Plan sizes</Heading>
      <ul className="plan-sizes">
        {plans.map(({ gb, price_inr }) => (
          <li key={gb}>
            <Text as="span" weight="bold">
              {gb} GB
              {gb === plan_gb && (
                <Badge tone="warn" size="s">
                  Your plan
                </Badge>
              )}
            </Text>
            <Text as="span" tone={price_inr === null ? "muted" : undefined}>
              {price_inr === null ? "Price not set yet" : `₹${price_inr.toLocaleString("en-IN")}`}
            </Text>
          </li>
        ))}
      </ul>
    </Card>
  );
}
