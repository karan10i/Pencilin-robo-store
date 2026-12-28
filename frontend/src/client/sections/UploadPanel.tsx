import { ButtonRow } from "../../components/ButtonRow";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import { Meter } from "../../components/ui/Meter";
import { Text } from "../../components/ui/Text";
import { count } from "../../lib/format";
import { nameOf } from "../../lib/paths";
import type { Job } from "../UploadProvider";
import "./UploadPanel.css";

interface Props {
  jobs: Job[];
  current: Job | undefined;
  sent: number; // bytes of the current file
  stopped: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onClose: () => void;
}

/** The box in the corner that shows how far the uploads are. */
export function UploadPanel({ jobs, current, sent, stopped, onCancel, onRetry, onClose }: Props) {
  const failed = jobs.filter((job) => job.state === "failed");
  const done = jobs.filter((job) => job.state === "done").length;

  const percent = current?.file.size ? Math.min(100, (sent / current.file.size) * 100) : 0;

  let heading: string;
  if (current) heading = `Uploading ${done + failed.length + 1} of ${jobs.length}`;
  else if (stopped) heading = `Upload stopped. ${count(done, "file")} uploaded`;
  else if (failed.length > 0) heading = `${done} uploaded, ${failed.length} failed`;
  else heading = `${count(done, "file")} uploaded`;

  return (
    <Card as="section" raised="l" strip className="upload-panel" aria-label="Uploads">
      <Heading as="p" size="s" role="status">
        {heading}
      </Heading>
      {current && (
        <>
          <Text lines={1}>{nameOf(current.path)}</Text>
          <Meter label="Current file" value={percent} />
        </>
      )}
      {failed.length > 0 && (
        <ul className="upload-errors">
          {failed.map((job) => (
            <li key={job.id}>
              <strong>{nameOf(job.path)}</strong> {job.error}
            </li>
          ))}
        </ul>
      )}
      <ButtonRow>
        {current ? (
          <Button onClick={onCancel}>Cancel</Button>
        ) : (
          <>
            {failed.length > 0 && <Button onClick={onRetry}>Try again</Button>}
            <Button onClick={onClose}>Close</Button>
          </>
        )}
      </ButtonRow>
    </Card>
  );
}
