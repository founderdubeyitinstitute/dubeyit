import { handleCreateRazorpayOrder } from "@/lib/razorpay-order-handler";

export async function POST(request: Request) {
  return handleCreateRazorpayOrder(request);
}
