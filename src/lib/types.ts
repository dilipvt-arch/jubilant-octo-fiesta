export type DocumentKind = "instruction" | "correspondence";

export type InstructionAction =
  | "add"
  | "amend"
  | "delete"
  | "clarify"
  | "retain"
  | "query";

export const ACTION_LABELS: Record<InstructionAction, string> = {
  add: "New provision",
  amend: "Amendment",
  delete: "Deletion",
  clarify: "Clarification",
  retain: "Retain as-is",
  query: "Open question",
};

export type Severity = "low" | "medium" | "high";

export interface ExtractedInstruction {
  identifier: string;
  title: string;
  action: InstructionAction;
  summary: string;
  quotedText: string | null;
}

export interface ExtractionResult {
  provisions: ExtractedInstruction[];
}

export interface DetectedInconsistency {
  description: string;
  severity: Severity;
  entryIds: string[];
}

export interface InconsistencyResult {
  inconsistencies: DetectedInconsistency[];
}
