import test from "node:test";
import assert from "node:assert/strict";
import { showBannerAd, showInterstitialAd, showRewardedAd } from "../src/services/ads.js";

test("ad hooks never report an impression or grant a reward before configuration", async () => {
  assert.deepEqual(await showBannerAd(null), { shown: false, reason: "not_configured" });
  assert.deepEqual(await showInterstitialAd("run-end"), { shown: false, reason: "not_configured" });
  assert.deepEqual(await showRewardedAd("double-coins"), { completed: false, reason: "not_configured" });
});
