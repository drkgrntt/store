package graph_test

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"gorm.io/datatypes"

	"storeapi/internal/models"
)

// salesQuery asks for every part of salesSummary. Money is in cents.
const salesQuery = `query($from:String!,$to:String!){ salesSummary(from:$from,to:$to){
  monthly{ month orders productSales shipping }
  topProducts{ productId title units productSales }
  sources{ source visits visitors }
  funnel{ productViews cartOpens checkoutOpens orders }
} }`

const (
	realUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"
	botUA  = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
)

func salesRange(e *Env, admin *models.User, from, to string) *Resp {
	return ordDo(e, salesQuery, map[string]any{"from": from, "to": to}, admin)
}

// salesHit inserts one analytics row at a chosen time.
func salesHit(t *testing.T, e *Env, at time.Time, ip, ua, modal, referrer, utm string) {
	t.Helper()
	q := map[string]any{}
	if utm != "" {
		q["utm_source"] = utm
	}
	raw, _ := json.Marshal(q)
	// Landing marks the first ping of a page load, the only one that knows
	// where the visitor came from. Sources are counted from these alone.
	a := &models.Analytic{IP: ip, UserAgent: ua, Page: "/", Modal: modal, Referrer: referrer, Landing: true, Query: datatypes.JSON(raw)}
	a.CreatedAt = at
	if err := e.DB.Create(a).Error; err != nil {
		t.Fatalf("creating analytic: %v", err)
	}
}

func day(y int, m time.Month, d int) time.Time {
	return time.Date(y, m, d, 12, 0, 0, 0, time.UTC)
}

func TestSalesSummaryRequiresAdmin(t *testing.T) {
	e := newEnv(t)
	user := e.NewUser("plain@x.com", false)

	salesRange(e, nil, "2026-01-01", "2026-12-31").HasError(t, "Not authenticated")
	salesRange(e, user, "2026-01-01", "2026-12-31").HasError(t, "Not allowed")
}

func TestSalesSummaryMonthlyTotals(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)
	buyer := e.NewUser("buyer@x.com", false)
	addr := ordAddress(t, e, buyer)
	p := ordProduct(t, e, "Hearts", 1400, 10, true, false)

	// November: one order, 2 x $14.00. December: one order, 1 x $14.00.
	ordOrder(t, e, buyer, addr, day(2026, time.November, 10), ordLine{P: p, Count: 2, Price: 1400})
	ordOrder(t, e, buyer, addr, day(2026, time.December, 3), ordLine{P: p, Count: 1, Price: 1400})
	// Outside the range, must not be counted.
	ordOrder(t, e, buyer, addr, day(2025, time.March, 3), ordLine{P: p, Count: 5, Price: 1400})

	r := salesRange(e, admin, "2026-11-01", "2026-12-31")
	r.NoErrors(t)
	if r.Len(t, "salesSummary.monthly") != 2 {
		t.Fatalf("want 2 months, got %s", r.Raw)
	}
	// Oldest month first. Shipping is the flat per-order cost, shown apart
	// from product sales; tax is not part of either.
	if r.Str(t, "salesSummary.monthly.0.month") != "2026-11" ||
		r.Num(t, "salesSummary.monthly.0.orders") != 1 ||
		r.Num(t, "salesSummary.monthly.0.productSales") != 2800 ||
		r.Num(t, "salesSummary.monthly.0.shipping") != float64(models.CurrentShippingCost) {
		t.Fatalf("november wrong: %s", r.Raw)
	}
	if r.Str(t, "salesSummary.monthly.1.month") != "2026-12" ||
		r.Num(t, "salesSummary.monthly.1.productSales") != 1400 {
		t.Fatalf("december wrong: %s", r.Raw)
	}
	if r.Num(t, "salesSummary.funnel.orders") != 2 {
		t.Fatalf("funnel orders should be 2: %s", r.Raw)
	}
}

func TestSalesSummaryCountsGuestOrders(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)
	p := ordProduct(t, e, "Hearts", 1000, 10, true, false)

	// A guest account is an ordinary user row whose password can never match
	// (see guestCheckout, on its own branch). Built directly so this test
	// doesn't depend on that branch.
	guest := models.User{Email: "guest@x.com", Password: "!guest-checkout-no-password"}
	if err := e.DB.Create(&guest).Error; err != nil {
		t.Fatal(err)
	}
	addr := ordAddress(t, e, &guest)
	ordOrder(t, e, &guest, addr, day(2026, time.December, 5), ordLine{P: p, Count: 1, Price: 1000})

	r := salesRange(e, admin, "2026-12-01", "2026-12-31")
	r.NoErrors(t)
	if r.Num(t, "salesSummary.monthly.0.orders") != 1 || r.Num(t, "salesSummary.monthly.0.productSales") != 1000 {
		t.Fatalf("guest order not counted: %s", r.Raw)
	}
}

func TestSalesSummaryTopProducts(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)
	buyer := e.NewUser("buyer@x.com", false)
	addr := ordAddress(t, e, buyer)
	a := ordProduct(t, e, "Seldom", 5000, 10, true, false)
	b := ordProduct(t, e, "Popular", 800, 10, true, false)

	ordOrder(t, e, buyer, addr, day(2026, time.December, 1),
		ordLine{P: a, Count: 1, Price: 5000}, ordLine{P: b, Count: 3, Price: 800})
	ordOrder(t, e, buyer, addr, day(2026, time.December, 2), ordLine{P: b, Count: 2, Price: 800})

	r := salesRange(e, admin, "2026-12-01", "2026-12-31")
	r.NoErrors(t)
	// Ranked by units sold: Popular (5) before Seldom (1) even though Seldom
	// earned more money per piece.
	if r.Str(t, "salesSummary.topProducts.0.title") != "Popular" ||
		r.Num(t, "salesSummary.topProducts.0.units") != 5 ||
		r.Num(t, "salesSummary.topProducts.0.productSales") != 4000 ||
		r.Str(t, "salesSummary.topProducts.1.title") != "Seldom" {
		t.Fatalf("top products wrong: %s", r.Raw)
	}
}

func TestSalesSummaryIgnoresBotsAndGroupsSources(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)
	at := day(2026, time.December, 10)

	// Real visitors: one from Pinterest (two pings), one from a UTM-tagged
	// link, one with no referrer, one referred by the site itself.
	salesHit(t, e, at, "1.1.1.1", realUA, "", "pinterest.com", "")
	salesHit(t, e, at, "1.1.1.1", realUA, "", "pinterest.com", "")
	salesHit(t, e, at, "2.2.2.2", realUA, "", "l.instagram.com", "instagram")
	salesHit(t, e, at, "3.3.3.3", realUA, "", "", "")
	salesHit(t, e, at, "4.4.4.4", realUA, "", "www.midwestdaisy.com", "")
	// Not people: crawlers, tools and a blank user agent.
	salesHit(t, e, at, "9.9.9.1", botUA, "", "", "")
	salesHit(t, e, at, "9.9.9.2", "curl/8.4.0", "", "", "")
	salesHit(t, e, at, "9.9.9.3", "", "", "", "")
	salesHit(t, e, at, "9.9.9.4", "HeadlessChrome/120", "", "", "")

	r := salesRange(e, admin, "2026-12-01", "2026-12-31")
	r.NoErrors(t)

	got := map[string][2]float64{}
	for i := 0; i < r.Len(t, "salesSummary.sources"); i++ {
		p := "salesSummary.sources." + string(rune('0'+i))
		got[r.Str(t, p+".source")] = [2]float64{r.Num(t, p+".visits"), r.Num(t, p+".visitors")}
	}
	// pinterest.com: 2 visits by 1 visitor. A UTM tag wins over the referrer.
	// No referrer and the site's own address both count as "direct".
	want := map[string][2]float64{
		"pinterest.com": {2, 1},
		"instagram":     {1, 1},
		"direct":        {2, 2},
	}
	if len(got) != len(want) {
		t.Fatalf("sources = %v, want %v (raw %s)", got, want, r.Raw)
	}
	for k, v := range want {
		if got[k] != v {
			t.Fatalf("source %q = %v, want %v (raw %s)", k, got[k], v, r.Raw)
		}
	}
}

func TestSalesSummaryFunnelCountsVisitorsOncePerStep(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)
	at := day(2026, time.December, 10)

	// Visitor A looks at two products, opens the cart twice, opens checkout.
	salesHit(t, e, at, "1.1.1.1", realUA, "detail", "", "")
	salesHit(t, e, at, "1.1.1.1", realUA, "detail", "", "")
	salesHit(t, e, at, "1.1.1.1", realUA, "cart", "", "")
	salesHit(t, e, at, "1.1.1.1", realUA, "cart", "", "")
	salesHit(t, e, at, "1.1.1.1", realUA, "checkout", "", "")
	// Visitor B only looks at a product.
	salesHit(t, e, at, "2.2.2.2", realUA, "detail", "", "")
	// A bot opening the cart must not count.
	salesHit(t, e, at, "9.9.9.9", botUA, "cart", "", "")
	// A hit outside the range must not count.
	salesHit(t, e, day(2025, time.January, 1), "5.5.5.5", realUA, "cart", "", "")

	r := salesRange(e, admin, "2026-12-01", "2026-12-31")
	r.NoErrors(t)
	if r.Num(t, "salesSummary.funnel.productViews") != 2 ||
		r.Num(t, "salesSummary.funnel.cartOpens") != 1 ||
		r.Num(t, "salesSummary.funnel.checkoutOpens") != 1 {
		t.Fatalf("funnel wrong: %s", r.Raw)
	}
}

// salesAdminHit is a hit made while signed in as the given user.
func salesAdminHit(t *testing.T, e *Env, at time.Time, u *models.User, ip, ua, modal string) {
	t.Helper()
	a := &models.Analytic{IP: ip, UserAgent: ua, Page: "/", Modal: modal, Landing: true, UserID: u.ID, Query: datatypes.JSON(`{}`)}
	a.CreatedAt = at
	if err := e.DB.Create(a).Error; err != nil {
		t.Fatalf("creating analytic: %v", err)
	}
}

func TestSalesSummaryIgnoresAdminTraffic(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)
	shopper := e.NewUser("shopper@x.com", false)
	at := day(2026, time.December, 10)

	// The admin browses signed in, and also from the same device before
	// signing in (those rows carry no user id but are the same visitor).
	salesAdminHit(t, e, at, admin, "7.7.7.7", realUA, "detail")
	salesHit(t, e, at, "7.7.7.7", realUA, "cart", "", "")
	salesHit(t, e, at, "7.7.7.7", realUA, "", "pinterest.com", "")
	// A signed-in shopper and an anonymous visitor are real traffic.
	salesAdminHit(t, e, at, shopper, "8.8.8.8", realUA, "detail")
	salesHit(t, e, at, "5.5.5.5", realUA, "detail", "", "")

	r := salesRange(e, admin, "2026-12-01", "2026-12-31")
	r.NoErrors(t)
	if r.Num(t, "salesSummary.funnel.productViews") != 2 ||
		r.Num(t, "salesSummary.funnel.cartOpens") != 0 {
		t.Fatalf("admin visitor leaked into the funnel: %s", r.Raw)
	}
	for i := 0; i < r.Len(t, "salesSummary.sources"); i++ {
		if r.Str(t, "salesSummary.sources."+string(rune('0'+i))+".source") == "pinterest.com" {
			t.Fatalf("admin visit counted as a source: %s", r.Raw)
		}
	}
}

func TestSalesSummaryRejectsBadRanges(t *testing.T) {
	e := newEnv(t)
	admin := e.NewUser("admin@x.com", true)

	salesRange(e, admin, "2026-12-31", "2026-01-01").HasError(t, "start")
	salesRange(e, admin, "not-a-date", "2026-01-01").HasError(t, "date")
	// More than 24 months is refused so one request can't scan everything.
	salesRange(e, admin, "2020-01-01", "2026-12-31").HasError(t, "24 months")
}

// ping is called with the Origin/User-Agent headers a browser sends, which
// the harness helpers don't set, so this posts the request itself.
func salesPing(t *testing.T, e *Env, ua string, referrer *string) {
	t.Helper()
	// referrer nil = a later ping in the same visit; non-nil (even "") = the
	// first ping of a page load, where "" means the visitor came direct.
	vars := map[string]any{"path": "/", "referrer": referrer}
	body, _ := json.Marshal(map[string]any{
		"query":     `mutation($path:String!,$referrer:String){ ping(path:$path, referrer:$referrer) }`,
		"variables": vars,
	})
	req := httptest.NewRequest(http.MethodPost, "/graphql", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", ua)
	req.Header.Set("Origin", "https://midwestdaisy.com")
	res, err := e.App.Test(req, -1)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(res.Body)
	if !bytes.Contains(raw, []byte("pong")) {
		t.Fatalf("ping failed: %s", raw)
	}
}

func TestPingStoresOnlyTheReferrerHost(t *testing.T) {
	e := newEnv(t)
	str := func(v string) *string { return &v }

	salesPing(t, e, realUA, str("https://www.pinterest.com/pin/12345/?secret=abc#frag"))
	salesPing(t, e, realUA, str(""))
	salesPing(t, e, realUA, str("not a url at all"))
	salesPing(t, e, realUA, nil)

	var rows []models.Analytic
	if err := e.DB.Order("created_at, id").Find(&rows).Error; err != nil {
		t.Fatal(err)
	}
	if len(rows) != 4 {
		t.Fatalf("want 4 analytics rows, got %d", len(rows))
	}
	byRef := map[string]int{}
	landings := 0
	for _, r := range rows {
		byRef[r.Referrer]++
		if r.Landing {
			landings++
		}
	}
	// Only the host is kept: no path, query string or fragment. Garbage and
	// missing referrers store nothing.
	if byRef["pinterest.com"] != 1 || byRef[""] != 3 || len(byRef) != 2 {
		t.Fatalf("referrers stored = %v", byRef)
	}
	// Three pings carried a referrer value (even empty); one did not.
	if landings != 3 {
		t.Fatalf("landing rows = %d, want 3", landings)
	}
}
