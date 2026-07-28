import { getAnthropicClient, CLAUDE_MODEL } from "./anthropic";
import type {
  DetectedInconsistency,
  DocumentKind,
  ExtractedInstruction,
  ExtractionResult,
  InconsistencyResult,
} from "./types";

const ACTION_ENUM = ["add", "amend", "delete", "clarify", "retain", "query"];
const SEVERITY_ENUM = ["low", "medium", "high"];

const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    provisions: {
      type: "array",
      description:
        "One entry per distinct clause, provision, or topic the document gives an instruction about.",
      items: {
        type: "object",
        properties: {
          identifier: {
            type: "string",
            description:
              "A short, stable, kebab-case key identifying the provision (e.g. 'clause-5', 'commencement', 'definitions-of-eligible-entity'). Reuse an identifier from the existing provisions list below whenever the instruction concerns the same provision, even if this document refers to it differently.",
          },
          title: {
            type: "string",
            description:
              "Short human-readable title, e.g. 'Clause 5 — Commencement' or 'Definition of \"eligible entity\"'.",
          },
          action: {
            type: "string",
            enum: ACTION_ENUM,
            description:
              "add = brand-new provision; amend = changes an existing provision; delete = remove a provision; clarify = clarifies intent without changing substance; retain = explicit instruction to leave as drafted; query = an open question or something the drafter must resolve.",
          },
          summary: {
            type: "string",
            description:
              "One or two plain-English sentences paraphrasing the instruction for this provision.",
          },
          quotedText: {
            anyOf: [{ type: "string" }, { type: "null" }],
            description:
              "A short verbatim excerpt from the source document supporting this instruction, or null if none is quotable.",
          },
        },
        required: ["identifier", "title", "action", "summary", "quotedText"],
        additionalProperties: false,
      },
    },
  },
  required: ["provisions"],
  additionalProperties: false,
};

const INCONSISTENCY_SCHEMA = {
  type: "object",
  properties: {
    inconsistencies: {
      type: "array",
      description:
        "Genuine conflicts or ambiguities between instructions for this provision over time. Do NOT report a later instruction that simply supersedes an earlier one in a clear, unambiguous way — that is normal drafting evolution, not an inconsistency.",
      items: {
        type: "object",
        properties: {
          description: {
            type: "string",
            description:
              "Plain-English explanation of the conflict or ambiguity, referencing what each instruction said and why they cannot both be followed as drafted.",
          },
          severity: {
            type: "string",
            enum: SEVERITY_ENUM,
            description:
              "high = directly contradictory requirements; medium = ambiguous about which instruction governs; low = minor tension or wording drift worth flagging to the instructing client.",
          },
          entryIds: {
            type: "array",
            items: { type: "string" },
            description: "The entry IDs (from the timeline provided) that conflict with each other.",
          },
        },
        required: ["description", "severity", "entryIds"],
        additionalProperties: false,
      },
    },
  },
  required: ["inconsistencies"],
  additionalProperties: false,
};

function firstJsonTextBlock(content: Array<{ type: string; text?: string }>): string {
  const block = content.find((b) => b.type === "text" && typeof b.text === "string");
  if (!block?.text) {
    throw new Error("Claude did not return a text block with the expected JSON output.");
  }
  return block.text;
}

export interface ExistingProvisionRef {
  identifier: string;
  title: string;
}

export async function extractInstructions(params: {
  documentText: string;
  documentKind: DocumentKind;
  documentLabel: string;
  existingProvisions: ExistingProvisionRef[];
}): Promise<ExtractionResult> {
  const { documentText, documentKind, documentLabel, existingProvisions } = params;
  const client = getAnthropicClient();

  const kindDescription =
    documentKind === "instruction"
      ? "formal drafting instructions sent to a legislative drafter"
      : "correspondence (an email or letter) discussing or revising drafting instructions";

  const existingList =
    existingProvisions.length > 0
      ? existingProvisions
          .map((p) => `- ${p.identifier}: ${p.title}`)
          .join("\n")
      : "(none yet — this is the first document in this project)";

  const system = `You are assisting a legislative drafter by extracting drafting instructions clause by clause from source documents.

For the document provided, identify every distinct provision, clause, or topic it gives an instruction about, and extract exactly one entry per provision touched. Be thorough: a single document may address many provisions.

Existing provisions already tracked in this project:
${existingList}

When this document's instruction concerns one of the provisions above, reuse its exact identifier so the instruction can be tracked against the same timeline. Only create a new identifier when the instruction is genuinely about a different provision or topic not already tracked.`;

  const userPrompt = `Document: "${documentLabel}" (${kindDescription})
---
${documentText}
---
Extract the clause-by-clause drafting instructions from this document.`;

  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 8000,
    system,
    output_config: {
      format: { type: "json_schema", schema: EXTRACTION_SCHEMA },
    },
    messages: [{ role: "user", content: userPrompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined to process this document.");
  }

  const text = firstJsonTextBlock(response.content as Array<{ type: string; text?: string }>);
  const parsed = JSON.parse(text) as { provisions: ExtractedInstruction[] };
  return { provisions: parsed.provisions };
}

export interface TimelineEntryRef {
  id: string;
  action: string;
  summary: string;
  quotedText: string | null;
  documentLabel: string;
  documentKind: DocumentKind;
  sourceDate: string;
}

export async function detectInconsistencies(params: {
  provisionTitle: string;
  entries: TimelineEntryRef[];
}): Promise<InconsistencyResult> {
  const { provisionTitle, entries } = params;
  if (entries.length < 2) {
    return { inconsistencies: [] };
  }

  const client = getAnthropicClient();

  const timelineText = entries
    .map((e, i) => {
      return `${i + 1}. [entryId: ${e.id}] ${e.sourceDate} — ${e.documentLabel} (${e.documentKind})
   Action: ${e.action}
   Instruction: ${e.summary}${e.quotedText ? `\n   Quoted: "${e.quotedText}"` : ""}`;
    })
    .join("\n\n");

  const system = `You are assisting a legislative drafter by reviewing the full history of instructions given for a single provision, in chronological order, and flagging any genuine inconsistencies — instructions that contradict each other, or that leave it ambiguous which instruction currently governs.

Do not flag a later instruction that clearly and unambiguously supersedes an earlier one — that is normal, healthy drafting evolution. Only flag real problems: contradictory requirements that both appear to still be in force, instructions that seem to have overlooked an earlier constraint, or wording that leaves genuine doubt about what the drafter should do.`;

  const userPrompt = `Provision: ${provisionTitle}

Instruction history (chronological):
${timelineText}

Identify any inconsistencies in this instruction history.`;

  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    system,
    output_config: {
      format: { type: "json_schema", schema: INCONSISTENCY_SCHEMA },
    },
    messages: [{ role: "user", content: userPrompt }],
  });

  if (response.stop_reason === "refusal") {
    return { inconsistencies: [] };
  }

  const text = firstJsonTextBlock(response.content as Array<{ type: string; text?: string }>);
  const parsed = JSON.parse(text) as { inconsistencies: DetectedInconsistency[] };
  return { inconsistencies: parsed.inconsistencies };
}
