import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { CheqiSDKError, ReceiptService } from "../dist/index.js";
import { validateReceiptJson } from "../dist/validation/receipt.js";

const cases = JSON.parse(gunzipSync(await readFile(new URL("./fixtures/parity-cases.json.gz", import.meta.url))));
const validPayload = () => JSON.parse(cases.find(entry => entry.name === "receipt-payload").input);

// The exact input text matters for malformed JSON, decimal precision and the UTF-8 limit.
test("Rust WASM matches every native reference report also used by the Java SDK", async () => {
  assert.equal(cases.length, 42);
  await Promise.all(cases.map(async ({ name, input, expected }) => {
    assert.deepEqual(await validateReceiptJson(input), JSON.parse(expected), name);
  }));
});

test("validate accepts typed dates and preserves the caller's decimal strings and dates", async () => {
  const service = new ReceiptService({}, {}, {});
  const payload = validPayload();
  payload.issueDate = new Date(payload.issueDate);
  payload.paymentDetails.dueDate = new Date(payload.paymentDetails.dueDate);
  payload.products[0].unitPrice = "8.9050000000000001";
  const original = structuredClone(payload);
  const report = await service.validate(payload);
  assert.deepEqual(report, { profile: "EN16931_CORE_2017_V1", valid: true, completeDocument: false, issues: [] });
  assert.deepEqual(payload, original);
});

test("invalid receipts return all issues and every issuing path rejects before external work", async () => {
  const calls = [];
  const boundary = new Proxy({}, { get: (_, method) => () => { calls.push(method); } });
  const service = new ReceiptService(boundary, boundary, boundary);
  const payload = validPayload();
  delete payload.paymentDetails.amountDue;
  delete payload.paymentDetails.roundingAmount;
  const report = await service.validate(payload);
  assert.equal(report.valid, false);
  assert.ok(report.issues.some(issue => issue.path === "paymentDetails.amountDue"));
  assert.ok(report.issues.some(issue => issue.path === "paymentDetails.roundingAmount"));

  const route = { routeFound: true, deliveryRouteType: "DIGITAL", matchId: "match", recipients: [{ id: "device" }] };
  for (const action of [
    () => service.issueReceipt({ paymentType: "CASH" }, payload),
    () => service.resumeReceipt("match", payload),
    () => service.issueDownloadReceipt({ paymentType: "CASH" }, payload),
    () => service.generateEncryptedReceiptEnvelope(route, payload)
  ]) {
    await assert.rejects(action, error => {
      assert.ok(error instanceof CheqiSDKError && error.isValidationError());
      assert.deepEqual(error.validationReport, report);
      for (const issue of report.issues) {
        assert.ok(error.message.includes(issue.ruleId) && error.message.includes(issue.path) && error.message.includes(issue.message));
      }
      return true;
    });
  }
  assert.deepEqual(calls, []);
});

test("serialization and unavailable WebAssembly yield distinct SDK errors", async (t) => {
  const service = new ReceiptService({}, {}, {});
  await assert.rejects(service.validate(null), { errorCode: "VALIDATION_ERROR" });
  const source = new Error("Cannot read POS data");
  await assert.rejects(service.validate({ get currency() { throw source; } }),
    error => error.errorCode === "VALIDATION_ERROR" && error.cause === source);
  t.mock.method(WebAssembly, "instantiate", () => { throw source; });
  await assert.rejects(service.issueReceipt({}, validPayload()),
    error => error.errorCode === "CONFIGURATION_ERROR" && error.cause === source);
});
