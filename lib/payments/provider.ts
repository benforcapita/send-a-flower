import { randomUUID } from "node:crypto";

export interface PaymentProvider {
  createCheckout(bouquetId: string, priceUsd: number): Promise<string>;
  verify(sessionId: string): Promise<boolean>;
}
export class MockProvider implements PaymentProvider {
  async createCheckout(bouquetId: string, priceUsd: number) {
    return `mock:${bouquetId}:${priceUsd}:${randomUUID()}`;
  }
  async verify(sessionId: string) {
    return (
      sessionId.startsWith("mock:") &&
      (process.env.NODE_ENV !== "production" || process.env.LOCAL_MOCK === "1")
    );
  }
}
