import type { Lead, LeadStatus } from "../../api/types";
import { ChoiceGroup } from "../../components/ChoiceGroup";
import { SearchBox } from "../../components/SearchBox";
import { Heading } from "../../components/ui/Heading";
import { groups } from "../decisions";
import "./LeadFilter.css";

interface Props {
  words: string;
  onWords: (words: string) => void;
  status: LeadStatus;
  onStatus: (status: LeadStatus) => void;
  /** The leads that match the words, in every group. */
  found: Lead[];
}

/** Which requests to show: by name or email, and by what was decided. */
export function LeadFilter({ words, onWords, status, onStatus, found }: Props) {
  return (
    <>
      <div className="lead-filter">
        <Heading as="h2">Requests</Heading>
        <SearchBox label="Search by name or email" value={words} onChange={(e) => onWords(e.target.value)} />
      </div>
      <ChoiceGroup
        label="Show requests"
        value={status}
        onChange={onStatus}
        choices={groups.map((group) => ({
          value: group.status,
          label: group.name,
          count: found.filter((lead) => lead.status === group.status).length,
        }))}
      />
    </>
  );
}
