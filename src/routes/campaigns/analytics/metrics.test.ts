import {
  CampaignFormat,
  CampaignSummaryFragment,
  DisplayedMetricsFragment,
} from "@/graphql-client/graphql";
import { DeepPartial } from "@apollo/client/utilities";
import assert from "node:assert";
import { getMetricDefinition, getMetricListForCampaign } from "./metrics";

const searchCampaign = {
  format: CampaignFormat.Search,
} as CampaignSummaryFragment;

const displayCampaign = {
  format: CampaignFormat.PushNotification,
} as CampaignSummaryFragment;

const metrics = {
  click: "4",
  conversion: "2",
  spendUsd: "10",
  rates: {
    costPerAcquisition: "7",
  },
} as DeepPartial<DisplayedMetricsFragment> as DisplayedMetricsFragment;

it("only makes eCPC available to admins on search campaigns", () => {
  expect(
    getMetricListForCampaign(searchCampaign, true).map((m) => m.id),
  ).toContain("ecpc");
  expect(
    getMetricListForCampaign(searchCampaign, false).map((m) => m.id),
  ).not.toContain("ecpc");
  expect(
    getMetricListForCampaign(displayCampaign, true).map((m) => m.id),
  ).not.toContain("ecpc");
});

it("makes CPA available to admins on search campaigns while preserving display CPA", () => {
  expect(
    getMetricListForCampaign(searchCampaign, true).map((m) => m.id),
  ).toContain("cpa");
  expect(
    getMetricListForCampaign(searchCampaign, false).map((m) => m.id),
  ).not.toContain("cpa");
  expect(getMetricListForCampaign(displayCampaign).map((m) => m.id)).toContain(
    "cpa",
  );
});

it("derives search eCPC and CPA from spend and event counts", () => {
  const ecpc = getMetricDefinition("ecpc");
  const cpa = getMetricDefinition("cpa");
  assert.ok(ecpc);
  assert.ok(cpa);

  expect(ecpc.getValue(metrics, searchCampaign).toString()).toBe("2.5");
  expect(cpa.getValue(metrics, searchCampaign).toString()).toBe("5");
  expect(cpa.getValue(metrics, displayCampaign).toString()).toBe("7");
});

it("returns zero for derived metrics when the denominator is zero", () => {
  const ecpc = getMetricDefinition("ecpc");
  const cpa = getMetricDefinition("cpa");
  assert.ok(ecpc);
  assert.ok(cpa);

  const zeroMetrics = {
    ...metrics,
    click: "0",
    conversion: "0",
  };

  expect(ecpc.getValue(zeroMetrics, searchCampaign).toString()).toBe("0");
  expect(cpa.getValue(zeroMetrics, searchCampaign).toString()).toBe("0");
});
