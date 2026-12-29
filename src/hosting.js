// The public frontend may be hosted separately from the race worker.
// The ordinary build keeps all requests on the current site.
export const legacyHome = 'https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site/'
export const backend = import.meta.env?.VITE_RACE_SERVER || ''
export const publicHome =
  typeof location !== 'undefined' && location.protocol === 'https:' ? location.origin + '/' : legacyHome
