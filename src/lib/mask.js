// How saved payout details are shown: only the last four characters, the rest as X.
// A PAN has 10 characters; account numbers vary in length, so they use a fixed pattern.
export const maskPan = (last4) => `XXXXXX${last4}`;
export const maskAccount = (last4) => `XXXX XXXX ${last4}`;
