package graph

// salesMaxMonths caps how far apart from and to may be.
const salesMaxMonths = 24

// salesNotBot keeps analytics rows that look like a person's browser. It's a
// heuristic on the user agent: blank agents, crawlers, headless browsers,
// command-line tools and uptime monitors are left out. Filtering happens when
// reading, so the 57k+ older rows are covered without rewriting them.
const salesNotBot = `useragent <> '' AND useragent !~* '(bot|crawl|spider|slurp|headless|curl|python|go-http|preview|monitor|kuma|lighthouse|facebookexternalhit)'`

// salesAdminDevices leaves out every device an admin used in the range, signed
// in or not: the shop owners browsing and testing their own site aren't
// customers. Rows made while signed in carry the admin's user id, but the same
// device's visits before signing in don't, so the device (IP plus browser) is
// matched, not just the user id. Takes two arguments: the range start and end.
const salesAdminDevices = `NOT EXISTS (
	SELECT 1 FROM analytics a2
	JOIN users u ON u.id = a2.user_id AND u.is_admin
	WHERE a2.created_at >= ? AND a2.created_at < ?
	  AND a2.ip = analytics.ip AND a2.useragent = analytics.useragent)`
