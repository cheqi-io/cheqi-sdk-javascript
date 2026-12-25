# Changelog

## Unreleased

## 3.4.0

- Send unpaid invoices to a buyer who approved you: use `invoiceGrantId` as the only identifier in `issueReceipt`.
- Add `invoiceService.confirmPayment` and `invoiceService.withdrawPayment` so buyers see when an invoice was paid.
- Refresh models from the OpenAPI specification, including `paymentUrl`. `MatchedRecipient.acceptedFormats` is removed because the API no longer returns it.

## 3.3.0

- Embed the matched seller in encrypted receipts and credit notes and expose the generated credit note payload model.

## 3.2.0

- Added local receipt validation through `await receiptService.validate(payload)`, using the Java SDK’s pinned Rust engine. Issuance now requires WebAssembly and rejects incomplete or inconsistent receipts with a structured validation report before contacting Cheqi.

## 3.1.1

- Let browsers and Shopify POS supply the `User-Agent` header for SDK requests. Node.js continues to send the SDK name and version.
- Refresh models from the production OpenAPI specification, including `ApiError` and updated descriptions of company identifier validation.

## 3.1.0

- Add encrypted credit-note download preparation using the normal receipt upload flow, with the original invoice document reference kept inside the encrypted payload.
- Refresh generated models from the production OpenAPI specification.

## 3.0.0

- Use shared Fetch and Web Crypto code for Node.js 20+ and portable runtimes; test Node and Chromium in CI.
- Preserve the full root SDK, including API-key and OAuth authentication, receipt and credit-note workflows, decryption, verification, download receipts, and stores.
- Add `issuer`, `crypto`, `models`, and `verification` subpath exports and token-provider authentication.
- Make low-level cryptography, hashing, and envelope generation asynchronous. See [the v3 migration guide](docs/migration-v3.md).
- Add v2 encrypted interoperability fixtures, an installed Node consumer fixture, a Chromium browser fixture, and issuer bundle analysis.
- Allow an injected `crypto` provider across all crypto paths and report missing methods or unavailable algorithms with `CryptoUnavailableError`.
- Generate UUIDv4 values with the configured `getRandomValues()` implementation; no `randomUUID()` global is required.
- Fix native browser Fetch invocation and cover default transport issuance in Chromium.
- Generate SDK version metadata during prebuild and check it against package.json before packaging.
- Use AbortController/timer timeouts without requiring AbortSignal.timeout, with cleanup after response-body reading.
- Publish structural crypto/transport types that compile without DOM/Node typings, retain URL-safe Base64 key decoding, and add default export conditions.
- Resolve token providers per attempt, classify provider failures as authentication errors, and allow one bounded 401 refresh for eligible operations.
- Document React Native/Hermes native crypto adapters and polyfill requirements without claiming native CI verification.
