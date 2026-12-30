import { createRoot } from 'react-dom/client'
import { loadFilings } from './loadFilings'
import Overview from './Overview'
import Financials from './Financials'
import Timeline from './Timeline'
import Records from './Records'
import '@fontsource-variable/manrope'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './index.css'

const root = createRoot(document.getElementById('root')!)
function start() {
  root.render(<main className="wrap py-16" role="status">Loading filings…</main>)
  loadFilings().then(data => {
    document.title = (data.company || 'Company story') + ' | FileSure'
    root.render(<main>
      <Overview data={data}/>
      <Financials data={data}/>
      <Timeline data={data}/>
      <Records data={data}/>
    </main>)
  }).catch((error: unknown) => {
    root.render(<main className="wrap py-16" role="alert">
      <h1>Couldn’t load the filings</h1>
      <p>{error instanceof Error ? error.message : 'Check the data file.'}</p>
      <button className="pill mt-4" onClick={start}>Try again</button>
    </main>)
  })
}
start()
