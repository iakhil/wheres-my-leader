import { officialReleaseUrl } from './dispatches.mjs'

// Discovery only. Never use post content, geotags or the author's profile
// as evidence for a visit. The API token is scoped to this request.
export async function discoverReleases(token, request = fetch) {
  if (!token) return []
  const endpoint = new URL('https://api.x.com/2/tweets/search/recent')
  endpoint.searchParams.set(
    'query',
    '(from:PMOIndia OR from:narendramodi) (url:pmindia.gov.in OR url:pm.gc.ca) -is:retweet -is:reply',
  )
  endpoint.searchParams.set('tweet.fields', 'entities')
  endpoint.searchParams.set('max_results', '10')
  const response = await request(endpoint, {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new Error('X API HTTP ' + response.status)
  const { data, errors } = await response.json()
  if (errors?.length && !data) throw new Error('X search failed')
  const links = new Set()
  if (data != null && !Array.isArray(data)) throw new Error('Unexpected X search response')
  for (const post of data || []) {
    const urls = post?.entities?.urls
    if (!Array.isArray(urls)) continue
    for (const link of urls) {
      if (!link) continue
      const url = officialReleaseUrl(link.unwound_url) || officialReleaseUrl(link.expanded_url)
      if (url) links.add(url)
    }
  }
  return [...links].slice(0, 5)
}
