import type { ReceiptSupplierParty } from "../types.js";
import { CheqiSDKError, ErrorCodes } from "../errors.js";

/** Only enrich the digital copy. The validated input remains available for download fallback. */
export function withSupplierParty(json: string, supplier?: ReceiptSupplierParty): string {
  if (!supplier) return json;
  const document = JSON.parse(json);
  if (!document || typeof document !== "object" || Array.isArray(document)) {
    throw new CheqiSDKError("Expected a JSON document object", { errorCode: ErrorCodes.VALIDATION_ERROR });
  }
  document.supplierParty = supplier;
  return JSON.stringify(document);
}
