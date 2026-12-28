import type { Overview } from "../../api/types";
import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import { Meter } from "../../components/ui/Meter";
import { Text } from "../../components/ui/Text";
import "./SpacePanel.css";

/** How many people can still be approved. */
export function SpacePanel({ space }: { space: Overview["space"] }) {
  const { places_left, sold_gb, total_gb, plan_gb } = space;
  return (
    <Card as="section" tone="info" raised="m" className="space-panel" aria-label="Space">
      <Heading as="p" className="places">
        <strong>{places_left}</strong> {places_left === 1 ? "place" : "places"} left
      </Heading>
      <div>
        <Meter
          role="meter"
          label="Space given to customers"
          value={sold_gb}
          max={total_gb}
          text={`${sold_gb} of ${total_gb} GB`}
        />
        <Text>
          {sold_gb} of {total_gb} GB given out, {plan_gb} GB for each person.
        </Text>
      </div>
    </Card>
  );
}
