package graph

// salesMaxMonths caps how far apart from and to may be.
const salesMaxMonths = 24

// salesNotBot keeps analytics rows that look like a person's browser. It's a
// heuristic on the user agent: blank agents, crawlers, headless browsers,
// command-line tools and uptime monitors are left out. Filtering happens when
// reading, so the 57k+ older rows are covered without rewriting them.
const salesNotBot = `useragent <> '' AND useragent !~* '(bot|crawl|spider|slurp|headless|curl|python|go-http|preview|monitor|kuma|lighthouse|facebookexternalhit)'`
