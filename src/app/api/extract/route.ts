import { NextRequest, NextResponse } from "next/server";
import path from "path";
import os from "os";
import fs from "fs/promises";
import { extractProfileRules, structureWithLLM } from "@/lib/extraction";
import type { UserProfile } from "@/lib/types";

export const runtime = "nodejs";

async function fileToText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const tmp = path.join(os.tmpdir(), `proofr-${Date.now()}-${file.name}`);
  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(tmp, buf);
  try {
    if (name.endsWith(".pdf")) {
      const { PDFParse } = await import("pdf-parse");
      const p = new PDFParse({ data: new Uint8Array(buf) });
      const out = await p.getText();
      await p.destroy();
      return out.text;
    }
    if (name.endsWith(".docx")) {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ path: tmp });
      return result.value;
    }
    if (name.endsWith(".txt")) return buf.toString("utf8");
    throw new Error("Unsupported file type. Upload a PDF, DOCX or paste text.");
  } finally {
    await fs.rm(tmp, { force: true });
  }
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const pasted = (form.get("text") as string) || "";
    let text = pasted;
    if (file && file.size > 0) {
      text = await fileToText(file);
    }
    if (!text || text.trim().length < 40) {
      return NextResponse.json(
        { error: "No usable text. Upload a CV (PDF/DOCX) or paste at least a few lines." },
        { status: 400 }
      );
    }
    let profile: UserProfile = extractProfileRules(text);
    // optional local LLM refinement (works without it)
    profile = await structureWithLLM(text, profile);
    return NextResponse.json({ profile, text_chars: text.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Extraction failed" }, { status: 500 });
  }
}
