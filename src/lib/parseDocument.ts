import { simpleParser } from "mailparser";

export interface ParsedDocument {
  text: string;
  sender: string | null;
  subject: string | null;
  sourceDate: Date | null;
}

function extOf(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx === -1 ? "" : filename.slice(idx + 1).toLowerCase();
}

/**
 * Parses an uploaded file's raw bytes into plain text plus whatever
 * provenance metadata the format carries (email sender/date, etc).
 * Falls back to treating unknown extensions as plain text.
 */
export async function parseUploadedFile(
  buffer: Buffer,
  filename: string
): Promise<ParsedDocument> {
  const ext = extOf(filename);

  if (ext === "eml") {
    const parsed = await simpleParser(buffer);
    const text = parsed.text || parsed.html || "";
    return {
      text: stripHtmlIfNeeded(text),
      sender: parsed.from?.text ?? null,
      subject: parsed.subject ?? null,
      sourceDate: parsed.date ?? null,
    };
  }

  if (ext === "docx") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value, sender: null, subject: null, sourceDate: null };
  }

  if (ext === "pdf") {
    const pdfParse = (await import("pdf-parse")).default;
    const result = await pdfParse(buffer);
    return { text: result.text, sender: null, subject: null, sourceDate: null };
  }

  // txt, md, or anything else — treat as UTF-8 plain text
  return { text: buffer.toString("utf-8"), sender: null, subject: null, sourceDate: null };
}

function stripHtmlIfNeeded(text: string): string {
  if (!/<[a-z][\s\S]*>/i.test(text)) return text;
  return text
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
