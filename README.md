# FileSure company story

Explore the fictional company in `public/data/filings.json` through a short interactive story. The app uses React, TypeScript, Vite, Tailwind and Recharts. Fonts and AI-generated conceptual illustrations are served locally. No backend is required.

![Desktop preview of the company story and four illustrated chapters](docs/overview.webp)

[View the mobile layout](docs/mobile.webp)

## Explore the story

- Use the plus buttons on the packaging illustration to see incorporation and funding details.
- Choose any chapter, expand a filing year, or switch to all filing years. Progress counts distinct chapters displayed during this visit, including the first open chapter. Nothing is locked.
- Choose a financial year for its figures and explicitly tagged filings. Switch between charts and the exact INR table. Amber markers identify values worth checking. Missing years stay blank.
- In Filing Explorer, filter by status and investigate the original values and how they were handled. Search the source filings by ID, form, year or date, or download the unchanged JSON.

Replace the public JSON with a compatible file to explore another company. The hero illustration is static. Only use data intended for public access when publishing the site.

## Run locally

Tested with Node 22.15 and npm 10.9.2.

```sh
npm ci
npm test
npm run build
npm run dev
```

## Data flow

1. `src/loadFilings.ts` fetches the file at runtime. The input must be a JSON object with a filings array. The loader rejects invalid responses and enforces a 10 MiB limit while streaming. Processing accepts up to 50,000 rows. These are browser resource limits chosen for the project. Parsing and analysis run on the main thread.
2. `src/normalize.ts` keeps the source array intact. Each normalized filing has an index into it. Amounts use INR, with decimal units shifted to paise before conversion. Unknown units, unsafe amounts and missing fields yield null values and issues. Dates accept YYYY-MM-DD and DD/MM/YYYY. A fiscal year like 2024-25 is stored by its start year.
3. `src/processFilings.ts` sorts timeline events by filing date and financial accounts separately by fiscal year. It returns the source rows, normalized filings, timeline, selected accounts, missing years, metrics and issues. Issue rows are zero-based source positions.
4. `src/journey.ts` groups events by filing year. Chapter boundaries use the earliest dated record, a first profitable account, a subsequent loss or intervening director departure, and a return to profit. Flagged outliers do not establish these milestones. The chapter titles are editorial interpretations. Records without usable dates remain accessible from the full list.

## Decisions

- Equivalent rows with the same ID and normalized date count once. Different versions sharing an ID stay visible and are excluded from metrics. Missing IDs are flagged and never used as deduplication keys.
- A single explicit Revised marker resolves competing accounts for a year. Unresolved years are flagged and excluded. The latest metric refers to the most recent selected year. Missing amounts stay null. Margin is profit divided by positive revenue, expressed as a percentage.
- A missing year between supplied account years is listed separately. No synthetic account is added.
- The review heuristic flags a local revenue or profit dip or spike by a factor of at least 10 against both immediately adjacent years with comparable signs. It preserves the reported figures. It cannot assess the endpoints or gaps.
- A repayment filed before the first registration for the same lender and amount triggers a possible chronology warning. No loan identity or debt balance is inferred.

The tests cover the supplied file, conflicting IDs, missing and malformed data, monetary precision, unusual values, missing years, loan chronology and input limits.
