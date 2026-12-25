import type { CheqiApiClient, RequestOptions } from "../types.js";

/**
 * Tells buyers when their invoice was paid. Issue the invoice itself with
 * `receiptService.issueReceipt`, using the buyer's `invoiceGrantId` and an amount due above zero.
 */
export class InvoiceService {
  constructor(
    private readonly apiClient: Pick<CheqiApiClient, "confirmInvoicePayment" | "withdrawInvoicePayment">
  ) {}

  /**
   * Confirms that you received the full payment. The buyer sees the invoice as paid. Safe to repeat.
   * @param paidAt The date you received the payment, as YYYY-MM-DD.
   */
  confirmPayment(cheqiReceiptId: string, paidAt: string, options?: RequestOptions | null): Promise<void> {
    return this.apiClient.confirmInvoicePayment(cheqiReceiptId, paidAt, options);
  }

  /** Withdraws a confirmation after a reversal or a mistake. Safe to repeat. */
  withdrawPayment(cheqiReceiptId: string, options?: RequestOptions | null): Promise<void> {
    return this.apiClient.withdrawInvoicePayment(cheqiReceiptId, options);
  }
}
