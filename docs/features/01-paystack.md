This is the paystack intergration context for rooqx pay. Rooqx pay uses paystack for mvp to collect payments from users, the payment is collected through paystack checkout which is a popup that appears on the user's screen, the checkout page is hosted on paystack's domain, so the user's payment information is not exposed to rooqx pay. The payment is then processed by paystack and the result is sent to rooqx pay through webhooks. Rooqx pay then updates the user's order status to paid and then settles the seller. 



Step 1: create a paystack account and get your api keys