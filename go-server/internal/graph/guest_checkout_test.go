package graph_test

// Integration tests for guestCheckout: a shopper gives only an email and gets
// a passwordless account plus a login cookie, so the existing cart, address
// and placeOrder flow works without a sign-up form. There is no Node
// equivalent; this is new behavior on top of register/login.

import (
	"strings"
	"testing"

	"storeapi/internal/models"
)

const guestQ = `mutation($e:String!){ guestCheckout(email:$e){ id email isAdmin tokens{ value userId } } }`

func TestGuestCheckoutCreatesAccountAndLogsIn(t *testing.T) {
	e := newEnv(t)

	r := e.Do(guestQ, map[string]any{"e": "buyer@example.com"}, nil)
	r.NoErrors(t)
	if r.Str(t, "guestCheckout.email") != "buyer@example.com" || r.Bool(t, "guestCheckout.isAdmin") {
		t.Fatalf("bad user: %s", r.Raw)
	}
	c := r.Cookie("token")
	if c == nil || c.Value == "" {
		t.Fatal("no auth cookie set")
	}
	authAssertSetCookie(t, c, false)

	// The cookie authenticates the follow-up requests of the normal flow.
	me := e.DoWithToken(`{ me { email } }`, nil, c.Value)
	me.NoErrors(t)
	if me.Str(t, "me.email") != "buyer@example.com" {
		t.Errorf("me = %s", me.Raw)
	}
}

func TestGuestCheckoutAccountCannotBeLoggedInto(t *testing.T) {
	e := newEnv(t)
	e.Do(guestQ, map[string]any{"e": "nopass@example.com"}, nil).NoErrors(t)

	u := authUserByEmail(t, e, "nopass@example.com")
	// No password, including the empty string and the stored value itself,
	// may ever authenticate this account.
	for _, pw := range []string{"", "guest", u.Password, "!"} {
		if u.ComparePassword(pw) == nil {
			t.Errorf("password %q authenticates a guest account", pw)
		}
		authNextSecond()
		r := e.Do(`mutation($e:String!,$p:String!){ login(email:$e,password:$p){ id } }`,
			map[string]any{"e": "nopass@example.com", "p": pw}, nil)
		if len(r.Errors) == 0 {
			t.Errorf("login with %q succeeded on a guest account", pw)
		}
	}
}

func TestGuestCheckoutRefusesExistingEmail(t *testing.T) {
	e := newEnv(t)
	existing := e.NewUser("taken@example.com", false)
	var tokensBefore, usersBefore int64
	e.DB.Model(&models.Token{}).Where("user_id = ?", existing.ID).Count(&tokensBefore)
	e.DB.Model(&models.User{}).Count(&usersBefore)

	// Same address in a different case must not slip past the check, and
	// must never hand out a session for the existing account.
	for _, email := range []string{"taken@example.com", "Taken@Example.com"} {
		r := e.Do(guestQ, map[string]any{"e": email}, nil)
		r.HasError(t, "already has an account")
		if r.Cookie("token") != nil {
			t.Errorf("%s: cookie set for an existing account", email)
		}
	}

	var tokensAfter, usersAfter int64
	e.DB.Model(&models.Token{}).Where("user_id = ?", existing.ID).Count(&tokensAfter)
	e.DB.Model(&models.User{}).Count(&usersAfter)
	if tokensAfter != tokensBefore || usersAfter != usersBefore {
		t.Errorf("state changed: tokens %d->%d, users %d->%d", tokensBefore, tokensAfter, usersBefore, usersAfter)
	}
}

func TestGuestCheckoutRejectsBadEmail(t *testing.T) {
	e := newEnv(t)
	for _, email := range []string{"", "not-an-email", "a@b"} {
		r := e.Do(guestQ, map[string]any{"e": email}, nil)
		if len(r.Errors) == 0 {
			t.Errorf("%q accepted", email)
		}
		if r.Cookie("token") != nil {
			t.Errorf("%q: cookie set", email)
		}
	}
	var n int64
	e.DB.Model(&models.User{}).Count(&n)
	if n != 0 {
		t.Errorf("%d users created from bad emails", n)
	}
}

// A guest session goes through the same cart + placeOrder path as any user.
func TestGuestCheckoutSessionCanBuy(t *testing.T) {
	e := newEnv(t)
	p := ordProduct(t, e, "Mug", 1000, 5, true, false)

	r := e.Do(guestQ, map[string]any{"e": "shopper@example.com"}, nil)
	r.NoErrors(t)
	tok := r.Cookie("token").Value
	guest := authUserByEmail(t, e, "shopper@example.com")
	addr := ordAddress(t, e, guest)

	add := e.DoWithToken(`mutation($p:String!){ addToCart(productId:$p){ count } }`,
		map[string]any{"p": p.ID}, tok)
	add.NoErrors(t)

	order := e.DoWithToken(ordPlaceDry,
		map[string]any{"a": addr.ID, "s": "pi_guest_secret_zzz"}, tok)
	order.NoErrors(t)
	if order.Str(t, "placeOrder.userId") != guest.ID ||
		!strings.EqualFold(order.Str(t, "placeOrder.user.email"), "shopper@example.com") {
		t.Errorf("order not attributed to the guest: %s", order.Raw)
	}
	if order.Num(t, "placeOrder.subTotal") != 1000 {
		t.Errorf("subTotal: %s", order.Raw)
	}
}
