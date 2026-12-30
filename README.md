# FileSure company story

The dashboard tells the story of the fictional company in `public/data/filings.json`. It uses React, TypeScript, Vite, Tailwind and Recharts. Fonts and the illustrative AI-generated warehouse image are served locally. No backend is required.

## Explore the dashboard

- Open a metric's question mark for a plain-language definition and exact rupee values. Cr means crore.
- Switch between charts and the exact INR table. The amber markers identify values worth checking. Missing years stay blank.
- Filter the timeline and expand a filing year to compare the submission dates with the financial years.
- Expand a data quality finding to see the source records. Search all original filings by ID, form, year or date, or download the unchanged JSON.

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

## Decisions

- Equivalent rows with the same ID and normalized date count once. Different versions sharing an ID stay visible and are excluded from metrics. Missing IDs are flagged and never used as deduplication keys.
- A single explicit Revised marker resolves competing accounts for a year. Unresolved years are flagged and excluded. The latest metric refers to the most recent selected year. Missing amounts stay null. Margin is profit divided by positive revenue, expressed as a percentage.
- A missing year between supplied account years is listed separately. No synthetic account is added.
- The review heuristic flags a local revenue or profit dip or spike by a factor of at least 10 against both immediately adjacent years with comparable signs. It preserves the reported figures. It cannot assess the endpoints or gaps.
- A repayment filed before the first registration for the same lender and amount triggers a possible chronology warning. No loan identity or debt balance is inferred.

The tests cover the supplied file, conflicting IDs, missing and malformed data, monetary precision, unusual values, missing years, loan chronology and input limits.
