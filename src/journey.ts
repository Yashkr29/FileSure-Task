import { money, type Report } from './display'
import type { Filing } from './normalize'

const titles = ['The beginning', 'Growth and expansion', 'Challenges and leadership changes', 'Recovery and latest performance']

// Chapters follow the calendar year a filing became available. Fiscal labels stay
// attached to the accounts. Without the relevant evidence a chapter stays absent.
export const filedYear = (f: Filing) => f.filed ? Number(f.filed.slice(0, 4)) : 0

export function buildJourney(data: Report) {
  const timeline = data.timeline.filter(f => f.filed && !f.conflict)
  if (!timeline.length) return []
  const accounts = data.accounts.filter(a => a.filed && !a.unusual)
  const start = filedYear(timeline[0])
  const firstProfit = accounts.find(a => (a.profitInr ?? 0) > 0)
  const growth = firstProfit ? filedYear(firstProfit) : 0
  const loss = accounts.find(a => firstProfit && a.year > firstProfit.year && (a.profitInr ?? 0) < 0)
  const leadership = timeline.find(f => filedYear(f) > growth && f.form === 'Director left')
  const changes = loss ? Math.min(filedYear(loss), leadership ? filedYear(leadership) : Infinity) : 0
  const recovery = accounts.find(a => loss && a.year > loss.year && filedYear(a) > filedYear(loss) && (a.profitInr ?? 0) > 0)
  const boundaries = [start, growth, changes, recovery ? filedYear(recovery) : 0]
  const chapters = boundaries.map((year, icon) => ({ year, icon }))
    .filter(({year, icon}) => year > Math.max(0, ...boundaries.slice(0, icon)))

  return chapters.map(({ year, icon }, i) => {
    const end = chapters[i + 1]?.year ?? Infinity
    const inRange = (f: Filing) => filedYear(f) >= year && filedYear(f) < end
    const rows = timeline.filter(inRange)
    const last = filedYear(rows[rows.length - 1])
    const events = data.timeline.filter(f => f.filed && inRange(f))
    const statements = accounts.filter(inRange)
    const first = statements[0]
    const final = statements.at(-1)
    const incorporation = rows.find(f => f.form === 'Incorporation')
    const raise = rows.find(f => f.raisedInr != null && f.form === 'Share allotment')
    const joined = rows.find(f => f.form === 'Director joined')
    const left = rows.find(f => f.form === 'Director left')
    const phrases: string[] = []
    if (incorporation) phrases.push('The company was incorporated in ' + filedYear(incorporation) +
      (incorporation.capitalInr == null ? '.' : ' with ' + money(incorporation.capitalInr) + ' in capital.'))
    if (icon === 2 && left?.name) phrases.push(left.name + ' left the board' +
      (joined?.name ? ' and ' + joined.name + ' joined.' : '.'))
    const highlight = icon === 2 ? loss : first
    if (highlight?.profitInr != null) {
      const value = highlight.profitInr
      const result = value === 0 ? 'broke even' :
        'reported a ' + (value > 0 ? 'profit' : 'loss') + ' of ' + money(Math.abs(value))
      phrases.push('In FY ' + highlight.label + ', the company ' + result + '.')
    }
    if (raise?.raisedInr != null) phrases.push('It raised ' + money(raise.raisedInr) +
      (raise.shares ? ' by issuing ' + raise.shares.toLocaleString('en-IN') + ' shares.' : ' through a share allotment.'))
    if (final?.revenueInr != null && final !== highlight) phrases.push('FY ' + final.label + ' revenue was ' + money(final.revenueInr) + '.')
    if (data.accounts.some(a => a.unusual && inRange(a))) phrases.push('One or more reports in this period need verification.')
    if (!phrases.length) phrases.push('The first dated filing was recorded in ' + year + '.')
    return {
      icon, events, story: phrases.join(' '), years: last === year ? String(year) : year + '–' + last,
      title: icon === 2 && !left && !joined ? 'Challenges' : titles[icon],
    }
  })
}
