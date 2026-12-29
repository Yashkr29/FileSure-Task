import { processFilings } from './processFilings'

export const MAX_BYTES = 10 * 1024 * 1024

// Count actual streamed bytes too, since Content-Length can be absent or compressed.
export async function readFilings(response: Response) {
  if (!response.ok) throw new Error('Could not fetch filings (HTTP ' + response.status + ')')
  if (!response.body) throw new Error('Empty filings file')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let json = ''
  try {
    if (Number(response.headers.get('content-length')) > MAX_BYTES)
      throw new Error('Filings file exceeds 10 MiB')
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BYTES) throw new Error('Filings file exceeds 10 MiB')
      json += decoder.decode(value, { stream: true })
    }
    json += decoder.decode()
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
  let input: unknown
  try {
    input = JSON.parse(json)
  } catch {
    throw new Error('Invalid JSON in filings file')
  }
  return processFilings(input)
}

export async function loadFilings() {
  return readFilings(await fetch(import.meta.env.BASE_URL + 'data/filings.json'))
}
