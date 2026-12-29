package graph

import "errors"

const guestPasswordPlaceholder = "!guest-checkout-no-password"

var errAccountExists = errors.New("This email already has an account. Please log in, or use Forgot Password to set a password.")
