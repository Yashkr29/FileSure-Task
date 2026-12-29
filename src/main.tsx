import { createRoot } from 'react-dom/client'
import { loadFilings } from './loadFilings'
import './index.css'

const root = createRoot(document.getElementById('root')!)
root.render(<main>Loading filings…</main>)
loadFilings().then(({ company, uniqueIds, metrics }) => {
  root.render(<main>{company ?? 'FileSure'} · {uniqueIds} unique filing IDs · {metrics.accountYears} financial years with accounts</main>)
}).catch((error: unknown) => {
  root.render(<main role="alert">{error instanceof Error ? error.message : 'Could not load filings'}</main>)
})
