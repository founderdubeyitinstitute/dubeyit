import type { ReferralSettings } from "@/types";

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  programEnabled: true,
  defaultCommissionType: "percent",
  defaultCommissionValue: 10,
  cookieDays: 30,
  itemRules: [
    {
      itemId: "ai-ml-genai-mastery",
      itemLabel: "7-Month AI, ML & GenAI Mastery",
      type: "flat",
      value: 3500,
    },
    {
      itemId: "embedded-stm32-esp32-iot",
      itemLabel: "Embedded Systems, STM32 & IoT",
      type: "flat",
      value: 2500,
    },
    {
      itemId: "services",
      itemLabel: "IT Solutions / Software & IoT Projects",
      type: "percent",
      value: 10,
    },
    {
      itemId: "store_order",
      itemLabel: "Hardware Kits & Custom PCs",
      type: "percent",
      value: 5,
    },
  ],
};
