import process from "node:process";
import { parseWebhook } from "../lib/polar/webhook-parser.mjs";

const cases = [
  {
    name: "checkout paid event",
    payload: {
      type: "checkout.paid",
      data: {
        customer: { id: "cus_1", email: "user@example.com" },
        metadata: { user_id: "user-123" },
        status: "succeeded",
      },
    },
    expected: { paid: true, externalUserId: "user-123" },
  },
  {
    name: "subscription active event",
    payload: {
      type: "subscription.active",
      data: {
        customer: { id: "cus_2", email: "user2@example.com" },
        subscription: { status: "active" },
      },
    },
    expected: { paid: true, externalUserId: "" },
  },
  {
    name: "subscription canceled event",
    payload: {
      type: "subscription.canceled",
      data: {
        customer: { id: "cus_3", email: "user3@example.com" },
        subscription: { status: "canceled" },
      },
    },
    expected: { paid: false, externalUserId: "" },
  },
  {
    name: "payment failed event",
    payload: {
      type: "payment.failed",
      data: {
        customer: { id: "cus_4", email: "user4@example.com" },
        order: { payment: { status: "failed" } },
      },
    },
    expected: { paid: false, externalUserId: "" },
  },
  {
    name: "fallback to customer external id",
    payload: {
      type: "checkout.paid",
      data: {
        customer: { id: "cus_5", external_id: "ext-1", email: "user5@example.com" },
      },
    },
    expected: { paid: true, externalUserId: "ext-1" },
  },
  {
    name: "extract plan slug from checkout metadata",
    payload: {
      type: "checkout.paid",
      data: {
        customer: { id: "cus_6", external_id: "ext-2", email: "user6@example.com" },
        checkout: { metadata: { plan_slug: "angels-basic" } },
      },
    },
    expected: { paid: true, externalUserId: "ext-2", planSlug: "angels-basic" },
  },
];

let failures = 0;
for (const testCase of cases) {
  const actual = parseWebhook(testCase.payload);
  const expectedPlanSlug = Object.prototype.hasOwnProperty.call(testCase.expected, "planSlug")
    ? testCase.expected.planSlug
    : actual.planSlug;
  const passed =
    actual.paid === testCase.expected.paid
    && actual.externalUserId === testCase.expected.externalUserId
    && actual.planSlug === expectedPlanSlug;
  if (passed) {
    console.log(`PASS ${testCase.name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${testCase.name}`);
    console.log(JSON.stringify({ actual, expected: testCase.expected }, null, 2));
  }
}

if (failures) {
  process.exitCode = 1;
} else {
  console.log(`All ${cases.length} webhook parser cases passed.`);
}
