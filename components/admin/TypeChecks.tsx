import { JOB_TYPE_NAMES, type JobType } from "@/lib/content/job-types";

export function TypeChecks({ value = [] }: { value?: JobType[] }) {
  return (
    <fieldset className="admin__types">
      <legend>Type</legend>
      {Object.entries(JOB_TYPE_NAMES).map(([type, name]) => (
        <label key={type}>
          <input type="checkbox" name="types" value={type} defaultChecked={value.includes(type as JobType)} /> {name}
        </label>
      ))}
    </fieldset>
  );
}
