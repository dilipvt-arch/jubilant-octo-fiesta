# Drafting Instruction Tracker

An assistant for legislative drafters. Upload drafting instructions and
correspondence for a bill; the app extracts instructions clause by clause,
tracks how each provision's instructions change over time, and flags
inconsistencies for review.

## How it works

1. Create a **project** for a bill.
2. Upload **drafting instructions** or **correspondence** (`.txt`, `.md`,
   `.eml`, `.docx`, `.pdf`, or pasted text).
3. Claude extracts one instruction entry per clause/provision the document
   addresses, matching it against provisions already tracked in the project
   so instructions about the same clause accumulate on one timeline.
4. After each upload, Claude reviews the full instruction history for every
   provision touched and flags genuine inconsistencies (contradictions or
   ambiguity about which instruction governs) — not routine amendments.
5. Each provision has a **timeline page** showing every instruction in
   chronological order, its source document, and any flagged
   inconsistencies.

## Setup

```bash
npm install
cp .env.example .env   # then fill in ANTHROPIC_API_KEY
npx prisma db push
npm run dev
```

Open http://localhost:3000.

`DATABASE_URL` defaults to a local SQLite file (`prisma/dev.db` via
`file:./dev.db`); swap the Prisma datasource for Postgres/MySQL for a
shared deployment.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma (SQLite by default)
- Anthropic Claude API (`claude-opus-5`) with structured outputs for
  extraction and inconsistency detection
- `mammoth` (.docx), `pdf-parse` (.pdf), `mailparser` (.eml)
