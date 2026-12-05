/** Engineering tags: their names, and the wording that suggests them in a job's public description. */

export const STRUCTURE_TYPES = { suspended: "Suspended", freestanding: "Freestanding", inflatable: "Inflatable", rigging: "Rigging", other: "Other" };
export const SETTINGS = { indoor: "Indoor", outdoor: "Outdoor" };
export const DURATIONS = { temporary: "Temporary", permanent: "Permanent" };
/** What small, medium and large mean is set in the database (scale_limits). */
export const SCALES = { small: "Small", medium: "Medium", large: "Large" };

export type Tags = {
  structure_types: string[];
  settings: string[];
  duration: string | null;
  /** Largest dimension in metres */
  size_m: number | null;
  materials: string[];
};
export type TagField = keyof Tags;
export const TAG_FIELDS: TagField[] = ["structure_types", "settings", "duration", "size_m", "materials"];
export const TAG_LABELS: Record<TagField, string> = {
  structure_types: "Structure type",
  settings: "Indoor or outdoor",
  duration: "Temporary or permanent",
  size_m: "Largest dimension (m)",
  materials: "Materials",
};

export type ScaleLimits = { small_under: number; large_over: number };
export const scaleHelp = (l: ScaleLimits) => `Small is under ${l.small_under} m, medium is ${l.small_under}–${l.large_over} m, large is over ${l.large_over} m.`;

// ---------------------------------------------------------------- suggestions

/** `sure`: the description says so, so it's saved. Otherwise it's only a "Maybe" for staff. */
export type Suggestion = { value: string[] | string | number; phrase: string; sure: boolean };

type Rule = { value: string; sure?: RegExp; maybe?: RegExp };

const RULES: Record<Exclude<TagField, "size_m">, Rule[]> = {
  structure_types: [
    { value: "suspended", sure: /\b(?:wire-)?suspended\b|\bhangs\b|\bhanging above\b/i, maybe: /\bmobiles?\b/i },
    { value: "freestanding", sure: /\bfree-?standing\b/i, maybe: /\bstage structures\b|\btower\b|\bstanding on the\b/i },
    { value: "inflatable", sure: /\binflatable\b/i },
    { value: "rigging", sure: /\brigged\b|\blighting rigging\b|, rigging,|\babseiling\b|\bflying system\b/i, maybe: /\brigging\b/i },
  ],
  settings: [
    { value: "indoor", sure: /\batrium\b|\binside the library\b|\bunderground concourse\b|\bauditorium space\b/i, maybe: /\bfitout\b|\bstudio –|\bCarriageworks\b/i },
    {
      value: "outdoor",
      sure: /\bheadland\b|\bentire foreshore\b|\bforecourt\b|\bopen ocean\b|\b(?:Hyde|Bigge|Mark’s|Parramatta) Park\b|\bBotanic Garden\b|\bwind-?powered\b|\bwind turbine\b|\blive winds\b|\bHarbour bridge\b|\bon Sydney Harbour\b|\bwaterways\b/i,
      maybe: /\bstadium\b|\bfa[cç]ade\b|\bstreet\b|\bfestival\b|\bparks?\b|\bbeach\b/i,
    },
  ],
  duration: [
    {
      value: "temporary",
      sure: /\btemporary structures?\b|\bpop-up bar\b|\bon display during\b|\bwill show as part of\b|\bconcert main stage\b|\bAustralian tour\b/i,
      maybe: /\bfestival\b|\bbiennale\b|\bexhibition\b|\bWhite Night\b|\bVivid Sydney\b|\blaunch\b|\bNew Year\b|\bChristmas\b|\bparade\b|\bSculptures? by the sea\b|\bdismantled\b|\bstage\b/i,
    },
    { value: "permanent", sure: /\bpermanent site-specific\b|\bpermanent (?:installation|artwork|sculpture)\b/i, maybe: /\bpublic art program\b|\bfitout\b/i },
  ],
  materials: [
    { value: "stainless steel", sure: /\bstainless steel\b/i },
    { value: "steel", sure: /(?<!stainless )\bsteel\b/i },
    { value: "aluminium", sure: /\balumini?um\b/i },
    { value: "timber", sure: /\btimber\b|\bpieces of wood\b|\bpine logs\b/i },
    { value: "plywood", sure: /\bplywood\b/i },
    { value: "bamboo", sure: /\bbamboo\b/i },
    { value: "acrylic", sure: /\bacrylic\b/i },
    { value: "glass", sure: /\bglass\b/i },
    { value: "copper", sure: /\bcopper\b/i },
    { value: "bronze", sure: /\bbronze\b/i },
    { value: "ceramic", sure: /\bceramics?\b/i },
    { value: "resin", sure: /\bresin\b/i },
    { value: "stone", sure: /\bin the form of rocks\b/i },
    { value: "concrete", sure: /\bconcrete\b/i },
    { value: "carbon fibre", sure: /\bcarbon fibre\b/i },
    { value: "polystyrene", sure: /\bpolystyrene\b|\bEPS\b/ },
    { value: "rope", sure: /\brope\b/i },
    { value: "plastic", maybe: /\bplastic\b/i },
  ],
};

/** Wording that looks like a match but isn't about the structure. */
const NOT_THESE =
  /suspend disbelief|ceramic bearing|BML Steel|steel fabricators|stronger than steel|light, glass, and water|rope rigging|Foreshore Authority|distance of [\d.]+ metres|Beetle [\d.]+ metres|P: \+61.*$|https?:\S+|www\.\S+/gi;

/** Jobs where the size mentioned is only of one part, so it isn't saved. */
const PART_ONLY = ["illawarra-placed-landscape", "tiffany-co-s-hardwear-collection-launch-sydney"];

/** The words around a match, cut between words. */
function around(text: string, at: number, length: number): string {
  const before = text.slice(0, at);
  const after = text.slice(at + length);
  return [
    before.length > 30 ? `…${before.slice(-30).replace(/^\S*\s/, "")}` : before,
    text.slice(at, at + length),
    after.length > 30 ? `${after.slice(0, 30).replace(/\s\S*$/, "")}…` : after,
  ].join("");
}

/** Tags suggested by a job's title and public description, each with the words it came from. */
export function suggestTags(slug: string, title: string, description: string): Partial<Record<TagField, Suggestion>> {
  const text = `${title} | ${description}`.replace(NOT_THESE, " ");
  const out: Partial<Record<TagField, Suggestion>> = {};

  for (const [field, rules] of Object.entries(RULES) as [Exclude<TagField, "size_m">, Rule[]][]) {
    for (const kind of ["sure", "maybe"] as const) {
      const found = rules.flatMap((r) => {
        const m = r[kind]?.exec(text);
        return m ? [{ value: r.value, phrase: around(text, m.index, m[0].length) }] : [];
      });
      // It's one or the other, so both means neither is certain
      if (!found.length || (field === "duration" && found.length > 1)) continue;
      const values = found.map((f) => f.value);
      out[field] = { value: field === "duration" ? values[0] : values, phrase: found.map((f) => f.phrase).join(" / "), sure: kind === "sure" };
      break;
    }
  }

  const sizes = [...text.matchAll(/(\d+(?:\.\d+)?)[\s-]?(?:m|met(?:re|er)s?)\b/gi)].sort((a, b) => Number(b[1]) - Number(a[1]));
  if (sizes.length) {
    const [m] = sizes;
    out.size_m = { value: Number(m[1]), phrase: around(text, m.index, m[0].length), sure: !PART_ONLY.includes(slug) };
  }
  return out;
}
