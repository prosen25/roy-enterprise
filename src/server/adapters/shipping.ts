import { awbNumber } from "@/lib/orders/format";

export interface ShippingProvider {
  createShipment(orderNo: string): Promise<{ courierName: string; awbNumber: string }>;
}

export const shippingProvider: ShippingProvider = {
  async createShipment() {
    return { courierName: "RoyExpress (simulated)", awbNumber: awbNumber() };
  },
};
