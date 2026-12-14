# Notes

## 1. Explore

- Created a Razorpay test-mode account (free) and generated test API keys.
- Read the quickstart: server creates an **order**, the browser opens **Checkout** with the order id, the result comes back with a **signature** that the server verifies.
- Test details I found on the Razorpay docs: (add the exact test card and UPI IDs you used)

## Check-in answers

1. **Why does our server never need the card number?** The customer types it on the provider's hosted page or secure frame. We only receive an order id and the result, so we stay out of heavy PCI scope.
2. **Browser says amount 100 for a 13,500 booking. What should the server do?** Ignore it. The browser sends only item ids and quantities, and the server calculates the total itself.
3. **Tab closed right after paying. How does the booking still get confirmed?** The provider calls our webhook from its server. We verify its signature and mark the booking paid.
4. **Why show a pending state at all?** Confirmation can arrive late (slow bank, delayed webhook). Pending stops us from wrongly saying "failed" and stops the customer from paying twice.

## 4. Reflect

What I learned:

- (add 2 or 3 lines in your own words)

Questions for the trainer:

- (add your questions here)
