/** Keyboard shortcuts: what the cheat sheet (press ?) lists, and what works on an enquiry. */

/** key: [the data-key of the field it opens, what it does] */
export const ENQUIRY_KEYS: Record<string, [field: string, what: string]> = {
  s: ["stage", "Change the status"],
  a: ["assign", "Choose who's handling it"],
  f: ["follow-up", "Set a follow-up date"],
  n: ["note", "Add a note"],
  r: ["reply", "Write a reply"],
};

/** "Mod" is ⌘ on a Mac and Ctrl on Windows. */
export const SHORTCUTS: Record<string, [key: string, what: string][]> = {
  Anywhere: [
    ["Mod K", "Search jobs and enquiries"],
    ["?", "Show this list"],
    ["Esc", "Close a pop-up, or leave a field"],
  ],
  "While searching": [
    ["↑ ↓", "Choose a result"],
    ["Enter", "Open it"],
  ],
  "On an enquiry": [...Object.entries(ENQUIRY_KEYS).map(([key, [, what]]): [string, string] => [key.toUpperCase(), what]), ["Mod Enter", "Save the note you're writing"]],
};
