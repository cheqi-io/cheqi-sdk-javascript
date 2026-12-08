import { base64ToBytes, bytesToArrayBuffer } from "../bytes.js";
import { CheqiSDKError, ErrorCodes } from "../errors.js";
import type { ReceiptPayload } from "../types.js";
import { serializeJson } from "../utils.js";

export interface InvoiceValidationIssue {
  ruleId: string;
  path: string;
  message: string;
}

export interface InvoiceValidationReport {
  profile: "EN16931_CORE_2017_V1";
  valid: boolean;
  completeDocument: false;
  issues: InvoiceValidationIssue[];
}

interface ValidatorExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  cheqi_validator_abi_version(): number;
  cheqi_validator_alloc(length: number): number;
  cheqi_validator_validate(): number;
  cheqi_validator_result_ptr(): number;
  cheqi_validator_result_len(): number;
}

let compiledModule: Promise<WebAssembly.Module> | undefined;

async function compileValidator(): Promise<WebAssembly.Module> {
  const { default: encoded } = await import("./bundle.js");
  return WebAssembly.compile(bytesToArrayBuffer(base64ToBytes(encoded)));
}

export function serializeReceipt(payload: ReceiptPayload): string {
  if (payload == null) {
    throw new CheqiSDKError("receiptPayload cannot be null", { errorCode: ErrorCodes.VALIDATION_ERROR });
  }
  try {
    // paymentDetails.dueDate is the OpenAPI date-only field on a receipt.
    const payment = payload.paymentDetails;
    const dueDate = payment?.dueDate;
    const json = serializeJson(dueDate instanceof Date
      ? { ...payload, paymentDetails: { ...payment, dueDate: dueDate.toISOString().slice(0, 10) } }
      : payload);
    if (json === undefined) throw new TypeError("Expected a JSON value");
    return json;
  } catch (cause) {
    throw new CheqiSDKError("receiptPayload cannot be serialized", { cause, errorCode: ErrorCodes.VALIDATION_ERROR });
  }
}

export async function validateReceiptJson(json: string): Promise<InvoiceValidationReport> {
  try {
    compiledModule ??= compileValidator().catch((error) => {
      compiledModule = undefined;
      throw error;
    });
    const module = await compiledModule;
    const instance = await WebAssembly.instantiate(module);
    const api = instance.exports as ValidatorExports;
    if (api.cheqi_validator_abi_version() !== 1) throw new Error("Unsupported receipt validator ABI");

    const bytes = new TextEncoder().encode(json);
    const pointer = api.cheqi_validator_alloc(bytes.length);
    if (pointer !== 0) {
      new Uint8Array(api.memory.buffer, pointer, bytes.length).set(bytes);
      api.cheqi_validator_validate();
    }
    // Both allocation and validation may grow memory and invalidate earlier views.
    const result = new Uint8Array(api.memory.buffer, api.cheqi_validator_result_ptr(), api.cheqi_validator_result_len());
    const report: InvoiceValidationReport = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(result));
    if (report.profile !== "EN16931_CORE_2017_V1" || report.completeDocument !== false ||
        !Array.isArray(report.issues) || report.valid !== (report.issues.length === 0) ||
        !report.issues.every(issue => issue && typeof issue.ruleId === "string" &&
          typeof issue.path === "string" && typeof issue.message === "string")) {
      throw new Error("Invalid receipt validator report");
    }
    return report;
  } catch (cause) {
    throw new CheqiSDKError("Receipt payload validator is unavailable", { cause, errorCode: ErrorCodes.CONFIGURATION_ERROR });
  }
}

export async function requireValidReceiptJson(payload: ReceiptPayload): Promise<string> {
  const json = serializeReceipt(payload);
  const report = await validateReceiptJson(json);
  if (!report.valid) {
    const details = report.issues.map(issue => `${issue.ruleId} at ${issue.path}: ${issue.message}`).join("; ");
    throw new CheqiSDKError(`receiptPayload validation failed: ${details}`, {
      errorCode: ErrorCodes.VALIDATION_ERROR, validationReport: report
    });
  }
  return json;
}
