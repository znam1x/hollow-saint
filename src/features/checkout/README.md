# Checkout (stage 6)

A demonstration checkout: contact and address, delivery, a simulated payment, an order saved in the
database, and an order status page. **There is no real payment**: no card fields, no card numbers,
no payment tokens, no payment provider. Pressing "Confirm payment (simulation)" only asks the
server to create the order.

## Flow

1. `/[locale]/cart` -> "Go to checkout".
2. `/[locale]/checkout` (`CheckoutForm`): steps 01 contact and address, 02 delivery, consent.
   Validated in the browser with the same Zod schema as on the server. Saves a draft in
   `sessionStorage` (this tab only) and goes on.
3. `/[locale]/checkout/payment` (`PaymentView`): asks the server for a quote (`quoteAction`), shows
   the real total, and the demo button. Success clears the cart and the draft, then opens
   `/[locale]/order/<publicId>`.
4. `/[locale]/order/[id]` (`orders/OrderStatusView`): number, date, status steps 01-04, items,
   delivery, totals. Shows no e-mail and no address (the link is the only key).

## Where things are decided (server only)

| What | Where |
| --- | --- |
| Input validation | `schema.ts` (Zod), used by both Server Actions |
| Price of every line | `pricing.ts` (`priceLines`): ready ring = `Product.basePricePence` now; custom ring = `calculatePrice(config)` |
| Shipping, free standard from £250, VAT | `shipping.ts` (rules in `src/lib/constants.ts`) |
| Creating the order | `service.ts` (`createOrder`), one Prisma transaction |
| The Server Actions | `actions.ts` (`quoteAction`, `placeOrderAction`) |

The request has **no price fields**. The schemas drop any price the browser sends along
(`pricePenceSeen`, `unitPricePence`, ...). The only number from the browser that is compared is
`expectedTotalPence`, the total the buyer agreed to: if the server computes another total, no order
is created and the buyer must accept the new one.

## Double submit

The browser makes one random UUID per checkout attempt (`draft.ts`) and sends it with every retry.
`Order.idempotencyKey` is UNIQUE:

1. an order with the key exists -> return it (`duplicate: true`), write nothing;
2. two requests race -> the unique index lets one transaction win, the other gets P2002 and
   returns the winner's order;
3. the button is also disabled while the request runs (a `ref` lock, so a double click cannot
   send twice before React re-renders).

## Order data

- Address in separate columns (`addressLine1`, `addressLine2`, `city`, `postcode`, `country`):
  easy to search and show in the admin area (stage 7), nothing to parse. Country is always
  "United Kingdom".
- `publicId`: 12 characters of Crockford base32 from `crypto.randomBytes` (60 random bits, not
  sequential). Shown as `HS-XXXX-XXXX-XXXX`; the URL uses the plain id.
- Status after the demo payment: `paid_simulated`. Steps on the order page: placed
  (`pending`, `paid`, `paid_simulated`), processing, shipped, delivered; `cancelled` is shown
  separately. Only the admin area (stage 7) will change a status.
- Log: `order created` with `publicId` and `totalPence` only (no e-mail, name or address).

## Not done on purpose

E-mail and SMS, admin area, real payment, address lookup, rate limiting of the Server Actions,
a Content-Security-Policy.
