import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { processFilings } from '../src/processFilings'
import { buildJourney } from '../src/journey'

const source = JSON.parse(readFileSync('public/data/filings.json', 'utf8'))

it('groups all milestones by filing year while retaining FY labels and warnings', () => {
  const data = processFilings(source)
  const chapters = buildJourney(data)
  expect(chapters.map(c => c.years)).toEqual(['2016–2017', '2018–2019', '2020–2021', '2022–2025'])
  expect(chapters.flatMap(c => c.events)).toEqual(data.timeline)
  expect(chapters[1].story).toContain('₹45 lakh')
  expect(chapters[2].story).toContain('Farah Khan')
  expect(chapters[2].story).toContain('FY 2019-20')
  expect(chapters[3].story).toContain('verification')
  expect(chapters[3].story).toContain('₹11.25 Cr')
})

it('does not invent milestones for sparse, missing or reordered data', () => {
  expect(buildJourney(processFilings({ filings: [] }))).toEqual([])
  expect(buildJourney(processFilings({ filings: source.filings.slice(0, 2) }))).toHaveLength(1)
  const reverse = processFilings({filings:[...source.filings].reverse()})
  expect(buildJourney(reverse).map(c => c.story)).toEqual(buildJourney(processFilings(source)).map(c => c.story))
})
