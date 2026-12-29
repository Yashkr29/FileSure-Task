import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { MAX_BYTES, readFilings } from '../src/loadFilings'
import { MAX_ROWS } from '../src/normalize'

it('loads the unchanged public file through the response parser', async () => {
  const result = await readFilings(new Response(readFileSync('public/data/filings.json', 'utf8')))
  expect(result.company).toBe('Tarangini Packaging Private Limited')
  expect(result.metrics.latest?.revenueInr).toBe(112_460_000)
  expect(result.issues.map(i => i.code).sort()).toEqual([
    'duplicate', 'missing-year', 'possible-loan-chronology', 'revised', 'unusual-amount',
  ])
})

it('rejects HTTP errors, empty responses, malformed JSON and invalid structures', async () => {
  await expect(readFilings(new Response(null, { status: 404 }))).rejects.toThrow('HTTP 404')
  await expect(readFilings(new Response())).rejects.toThrow('Empty')
  await expect(readFilings(new Response('{'))).rejects.toThrow('Invalid JSON')
  await expect(readFilings(new Response('{}'))).rejects.toThrow('Expected a filings array')
})

it('rejects excessive row counts and files with or without Content-Length', async () => {
  const oversized = JSON.stringify({ filings: Array(MAX_ROWS + 1).fill(null) })
  await expect(readFilings(new Response(oversized))).rejects.toThrow('Too many filings')
  const headers = { 'Content-Length': String(MAX_BYTES + 1) }
  await expect(readFilings(new Response('{}', { headers }))).rejects.toThrow('10 MiB')
  await expect(readFilings(new Response(new Uint8Array(MAX_BYTES + 1)))).rejects.toThrow('10 MiB')
})

it('handles 50,000 out-of-order filings at the supported limit', async () => {
  const filings = Array.from({ length: MAX_ROWS }, (_, i) => ({
    id: String(i), form: 'Share allotment', shares: 1, raised_inr: 123,
    filed: i % 2 ? '2020-01-01' : '2023-01-01',
  }))
  const result = await readFilings(new Response(JSON.stringify({ filings })))
  expect(result.uniqueIds).toBe(MAX_ROWS)
  expect(result.issues).toEqual([])
  expect(result.timeline[0].filed).toBe('2020-01-01')
  expect(result.timeline.at(-1)?.raisedInr).toBe(123)
  expect(result.metrics.latest).toBeNull()
}, 15000)
