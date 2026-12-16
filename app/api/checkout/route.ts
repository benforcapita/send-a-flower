import { api, Problem, session } from "@/lib/api";
import { id, store, type Order } from "@/lib/db/store";
import { MockProvider } from "@/lib/payments/provider";
import { bouquetPriceCents, bouquetPriceUsd } from "@/lib/payments/pricing";

export function POST() {
  return api(async () => {
    const provider = new MockProvider(),
      db = store();
    const orderId = id();
    const order: Order = {
      id: orderId,
      user_id: await session(),
      provider: "mock",
      amount_minor: bouquetPriceCents,
      provider_ref: await provider.createCheckout(orderId, bouquetPriceUsd),
      status: "pending",
    };
    await db.order(order);
    if (!(await provider.verify(order.provider_ref)))
      throw new Problem("Mock checkout is disabled", 403);
    order.status = "paid";
    await db.order(order);
    return { id: orderId, status: order.status };
  });
}
