# Runtime support and entry points

`@cheqi/sdk` is tested on Node.js 20+ and Chromium. Its portable issuer can be used in JavaScript runtimes that provide the required standard APIs. Deno, Bun, and Cloudflare Workers are not exercised in CI.

The shared protocol uses Fetch, Web Crypto, typed arrays, `TextEncoder`/`TextDecoder`, `atob`/`btoa`, URL, `AbortController`, and timers. `AbortSignal.timeout` is not required: the SDK uses a controller and a timer per HTTP attempt, including response-body reading, and releases the timer when the request completes. There is no dependency on `window`, `document`, Node built-ins, `Buffer`, or `require`. The `fetch` and `crypto` configuration options accept compatible implementations without modifying globals.

Published declarations use structural crypto and transport interfaces. Consumers can compile with only `lib: ["es2022"]`, without DOM or Node types or `skipLibCheck`. Standard browser/Node Fetch and Web Crypto implementations remain assignable to those interfaces.

## Trusted backend

```ts
import { CheqiSDK, Environment } from "@cheqi/sdk";

const sdk = new CheqiSDK({
  apiEndpoint: Environment.PRODUCTION,
  apiKey: process.env.CHEQI_API_KEY!
});

await sdk.receiptService.issueReceipt(identificationDetails, receiptPayload);
```

The root SDK includes matching, issuance, download receipts, decryption, verification, credit notes, and store APIs. API keys are suitable for trusted servers. OAuth access tokens remain available on individual operations. The `fetch` option accepts a custom Fetch-compatible transport, and `apiClient` accepts a full custom client.

## Browser and worker

```ts
import { createCheqiIssuer, Environment } from "@cheqi/sdk/issuer";

const issuer = createCheqiIssuer({
  apiEndpoint: Environment.PRODUCTION,
  accessTokenProvider: async () => getShortLivedToken(),
  crypto: platformCrypto,
  fetch: platformFetch
});

await issuer.issueReceipt(identificationDetails, receiptPayload);
```

The issuer entry point exports receipt payload helpers and avoids importing decryption, private-key handling, XML verification, and store administration. The token provider runs for each HTTP attempt, including transport retries. Keep long-lived credentials out of browser bundles. Callers can pass an `accessToken` per receipt operation when they already hold a scoped token.

Provider failures and empty tokens throw `CheqiApiError` with `AUTHENTICATION_FAILED` before sending a request. A retryable operation receiving HTTP 401 can resolve the provider again once, within the configured retry budget. Explicit access tokens are never replaced by the provider, and non-idempotent submissions are never automatically replayed. The application owns token caching and renewal; the SDK does not perform an OAuth refresh itself.

Omit `crypto` and `fetch` to use their global implementations. A `CryptoProvider` needs `subtle` and `getRandomValues`; `randomUUID` is not needed. One configured provider supplies receipt and credit-note encryption, recipient decryption, JSON/XML hashes, download links, download encryption/decryption, and UUIDv4 randomness. The standalone crypto services accept the provider in their constructors; download functions and `sha256Hex` accept it as their last optional argument.

Missing crypto methods and unavailable AES-256-GCM, RSA-OAEP/SHA-256, or SHA-256 algorithms throw `CryptoUnavailableError` with `errorCode: "CONFIGURATION_ERROR"`. Its `capability` names the failing operation and its message explains how to supply an implementation. Invalid keys and modified ciphertext remain encryption/decryption errors. The SDK never substitutes insecure randomness, uploads plaintext on crypto failure, or falls back to a Node implementation. Provider validation is lazy, so non-crypto backend APIs remain usable independently.

Receipt validation and issuance require WebAssembly compilation and instantiation. The npm package includes the Rust engine in a lazy-loaded ES module. Browser bundlers with code splitting can emit it as a separate chunk. Browser content security policies must allow WebAssembly compilation. React Native applications using these operations need a compatible WebAssembly runtime in addition to the APIs below.

## React Native and Hermes

Hermes alone does not provide the Web Crypto implementation required by the SDK. React Native applications must supply a native-backed provider with AES-GCM, RSA-OAEP/SHA-256, SHA-256, and secure `getRandomValues`, and provide any missing encoding, URL, Fetch, or AbortController APIs at application startup.

The 1.x Web Crypto API in [react-native-quick-crypto](https://github.com/margelo/react-native-quick-crypto) is an adapter option. Its [upstream coverage](https://github.com/margelo/react-native-quick-crypto/blob/main/.docs/implementation-coverage.md) lists the algorithms and key-import operations used here. Follow that library's native installation guide and choose a release compatible with your app's React Native architecture. It is an optional application dependency; the SDK does not bundle it or require Node-module aliases.

```ts
import QuickCrypto from "react-native-quick-crypto";
import { createCheqiIssuer, Environment } from "@cheqi/sdk/issuer";

const issuer = createCheqiIssuer({
  apiEndpoint: Environment.PRODUCTION,
  apiKey, // Supplied by the application.
  crypto: {
    subtle: QuickCrypto.subtle,
    getRandomValues: (bytes) => QuickCrypto.getRandomValues(bytes)
  }
});
```

CI checks provider injection with global crypto removed and strict declarations without DOM/Node types. It does not launch React Native/Hermes or verify a native adapter on iOS/Android, so that combination still needs application-level testing. These checks do not imply that Hermes supplies browser APIs by itself.

## Other entry points

| Import | Purpose |
| --- | --- |
| `@cheqi/sdk` | Full SDK |
| `@cheqi/sdk/issuer` | Matching, receipt issuance, encrypted submission and fallback |
| `@cheqi/sdk/crypto` | Web Crypto encryption and decryption |
| `@cheqi/sdk/verification` | JSON and XML canonicalization and async hashes |
| `@cheqi/sdk/models` | Models and value factories |
| `@cheqi/sdk/download` | Encrypted download links |

The installed-package consumer fixture checks Node and Chromium, including Node-to-Chromium and Chromium-to-Node decryption using the legacy protocol. The issuer entry chunk has a 25 KB gzip budget with esbuild minification and code splitting. The validator chunk loads on first use. It contains no Node built-ins, `Buffer` shim, `require`, or crypto shim. Test fixtures are excluded from the published SDK.
