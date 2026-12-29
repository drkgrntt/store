package graph

import (
	"net/url"
	"strings"
)

// referrerHost reduces the browser's document.referrer to just its host
// ("pinterest.com"): no path, query string or fragment is kept, and junk
// stores nothing. nil means a later ping in the same visit.
func referrerHost(referrer *string) string {
	if referrer == nil || *referrer == "" {
		return ""
	}
	u, err := url.Parse(*referrer)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return ""
	}
	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	if len(host) > 255 {
		return ""
	}
	return host
}
