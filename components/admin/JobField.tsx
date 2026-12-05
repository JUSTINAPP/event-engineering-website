"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { STATES, type FieldName, type FieldOptions, type Place } from "@/lib/admin/job";
import { DURATIONS, scaleHelp, SETTINGS, STRUCTURE_TYPES, TAG_LABELS } from "@/lib/admin/tags";
import { JOB_TYPE_NAMES } from "@/lib/content/job-types";

type Props = {
  field: FieldName;
  value?: unknown;
  options: FieldOptions;
  /** For changes the form's onChange can't see, like removing a client. */
  onEdit: () => void;
};

/** One of a job's details or tags. Server Actions read them with readFields (lib/admin/fields.ts). */
export function JobField({ field, value, options, onEdit }: Props) {
  const list = Array.isArray(value) ? value : [];
  switch (field) {
    case "client":
      return <Chips name="client" label="Client" value={typeof value === "string" && value ? value.split(/;\s*/) : []} options={options.clients} onEdit={onEdit} />;
    case "materials":
      return <Chips name="materials" label={TAG_LABELS.materials} value={list} options={options.materials} onEdit={onEdit} />;
    case "location":
      return <Places value={list} options={options.places} onEdit={onEdit} />;
    case "types":
      return <Checks name="types" label="Type" names={JOB_TYPE_NAMES} value={list} />;
    case "structure_types":
      return <Checks name="structure_types" label={TAG_LABELS.structure_types} names={STRUCTURE_TYPES} value={list} />;
    case "settings":
      return <Checks name="settings" label={TAG_LABELS.settings} names={SETTINGS} value={list} />;
    case "duration":
      return (
        <label>
          {TAG_LABELS.duration}
          <select name="duration" defaultValue={String(value ?? "")}>
            <option value="" />
            {Object.entries(DURATIONS).map(([v, name]) => (
              <option key={v} value={v}>
                {name}
              </option>
            ))}
          </select>
        </label>
      );
    case "size_m":
      return (
        <div>
          <label>
            {TAG_LABELS.size_m}
            <input name="size_m" inputMode="decimal" maxLength={8} defaultValue={String(value ?? "")} />
          </label>
          <span className="admin__help">{scaleHelp(options.scale)}</span>
        </div>
      );
    case "year":
      return (
        <label>
          Year
          <input name="year" inputMode="numeric" maxLength={4} defaultValue={String(value ?? "")} />
        </label>
      );
  }
}

function Checks({ name, label, names, value }: { name: string; label: string; names: Record<string, string>; value: string[] }) {
  return (
    <fieldset className="admin__types">
      <legend>{label}</legend>
      {Object.entries(names).map(([v, text]) => (
        <label key={v} className="admin__check">
          <input type="checkbox" name={name} value={v} defaultChecked={value.includes(v)} /> {text}
        </label>
      ))}
    </fieldset>
  );
}

/** Picked from the browser's suggestions, rather than typed. */
const picked = (e: { nativeEvent: Event }) => {
  const how = (e.nativeEvent as InputEvent).inputType;
  return !how || how === "insertReplacementText";
};

/** Several values, suggested as you type. Enter or a comma adds one. */
function Chips(props: { name: string; label: string; value: string[]; options: string[]; onEdit: () => void }) {
  const { name, label, options, onEdit } = props;
  const id = useId();
  const [items, setItems] = useState(props.value);
  const [typed, setTyped] = useState("");
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

  const add = (text: string) => {
    const value = text.trim();
    setTyped("");
    if (!value || items.some((i) => same(i, value))) return;
    // Use the spelling that's already there
    setItems([...items, options.find((o) => same(o, value)) ?? value]);
    onEdit();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === "Enter" || e.key === ",") && typed.trim()) {
      e.preventDefault();
      add(typed);
    } else if (e.key === "Backspace" && !typed && items.length) {
      setItems(items.slice(0, -1));
      onEdit();
    }
  };

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {items.length > 0 && (
        <ul className="admin__chips">
          {items.map((i) => (
            <li key={i}>
              <input type="hidden" name={name} value={i} />
              <button
                type="button"
                className="admin__chip"
                aria-label={`Remove ${i}`}
                onClick={() => {
                  setItems(items.filter((x) => x !== i));
                  onEdit();
                }}
              >
                {i} ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Named too, so something typed but not added yet is still saved */}
      <input
        id={id}
        name={name}
        list={`${id}-list`}
        autoComplete="off"
        maxLength={200}
        value={typed}
        onChange={(e) => (picked(e) ? add(e.target.value) : setTyped(e.target.value))}
        onKeyDown={onKeyDown}
        onBlur={() => add(typed)}
      />
      <datalist id={`${id}-list`}>
        {options
          .filter((o) => !items.some((i) => same(i, o)))
          .map((o) => (
            <option key={o} value={o} />
          ))}
      </datalist>
    </div>
  );
}

const NOWHERE: Place = { venue: "", suburb: "", state: "", country: "" };
const OVERSEAS = "Overseas";

/** One or more places. Picking a venue that's been used before fills in the rest. */
function Places({ value, options, onEdit }: { value: Place[]; options: Place[]; onEdit: () => void }) {
  const id = useId();
  const [rows, setRows] = useState(() => (value.length ? value : [NOWHERE]).map((p) => ({ ...p, overseas: !!p.country })));
  const change = (n: number, patch: Partial<(typeof rows)[number]>) => {
    setRows(rows.map((r, i) => (i === n ? { ...r, ...patch } : r)));
    onEdit();
  };
  const fill = (n: number, key: "venue" | "suburb", text: string) => {
    const known = options.find((o) => o[key] && o[key].toLowerCase() === text.toLowerCase());
    if (!known) return change(n, { [key]: text });
    const { venue, suburb, state, country } = known;
    change(n, { ...(key === "venue" ? { venue } : {}), suburb, state, country, overseas: !!country });
  };
  const unique = (key: "venue" | "suburb") => [...new Set(options.map((o) => o[key]).filter(Boolean))];
  const saved = rows.map(({ venue, suburb, state, country, overseas }) => ({ venue, suburb, state: overseas ? "" : state, country: overseas ? country : "" }));

  return (
    <fieldset className="admin__places">
      <legend>Location</legend>
      <input type="hidden" name="places" value={JSON.stringify(saved)} />
      {rows.map((r, n) => (
        <div key={n} className="admin__gaps">
          <label>
            Venue
            <input list={`${id}-venue`} autoComplete="off" maxLength={100} value={r.venue} onChange={(e) => fill(n, "venue", e.target.value)} />
          </label>
          <label>
            Suburb or city
            <input list={`${id}-suburb`} autoComplete="off" maxLength={100} value={r.suburb} onChange={(e) => fill(n, "suburb", e.target.value)} />
          </label>
          <label>
            State
            <select
              value={r.overseas ? OVERSEAS : r.state}
              onChange={(e) => change(n, e.target.value === OVERSEAS ? { overseas: true, state: "" } : { overseas: false, state: e.target.value })}
            >
              {["", ...STATES, OVERSEAS].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {r.overseas && (
            <label>
              Country
              <input maxLength={100} value={r.country} onChange={(e) => change(n, { country: e.target.value })} />
            </label>
          )}
        </div>
      ))}
      <button type="button" className="admin__link" onClick={() => setRows([...rows, { ...NOWHERE, overseas: false }])}>
        Add another location
      </button>
      {(["venue", "suburb"] as const).map((key) => (
        <datalist key={key} id={`${id}-${key}`}>
          {unique(key).map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      ))}
    </fieldset>
  );
}
