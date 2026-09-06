// Deliberate product language. Import these constants instead of writing state
// sentences in components; changing one is a reviewable product decision.
export const STATE = {
  never_run: "Not run yet.",
  queued: "Queued — waiting for a worker.",
  running: "Running.",
  failed: "This run failed and produced no finding.",
  raw_swept: "The raw data behind this finding has been released.",
  raw_gone: "The raw data behind this finding is gone for good.",
} as const;

export const STATE_DETAIL = {
  never_run: "This recipe has never produced a finding.",
  queued: "It will start when one picks it up.",
  running: null,
  failed: null,
  raw_swept: "The finding and its references are unchanged.",
  raw_gone: "The finding stands, but the source cannot be re-read.",
} as const;

export const TRUST = {
  citable: "Citable research",
  snapshot: "Static snapshot",
  draft: "Draft research",
} as const;

export const SKIP_REASON = {
  snapshot: "Snapshot — not refreshed",
  in_flight: "Already running",
} as const;

export const VERB = {
  runAgain: "Run again",
  fixRecipe: "Fix the recipe",
  markMilestone: "Mark as milestone",
} as const;

export const APP_COPY = {
  documents: "Documents",
  workspaceTitle: "Choose a document",
  emptyTitle: "No document open",
  emptyDetail: "Choose a document from the rail to open its canvas.",
  darkMode: "Dark workspace",
} as const;

export const ERROR_COPY = {
  retry: "Run again",
  fix: "Fix the recipe",
  dismiss: "Dismiss",
  network: "The workspace could not be reached.",
} as const;

export type ExecutionState = keyof typeof STATE;
