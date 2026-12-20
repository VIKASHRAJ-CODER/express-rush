let adapter = null;
let rewardedReady = false;

export function configureAds(adsAdapter) {
  adapter = adsAdapter;
}

export function getAdsStatus() {
  return {
    configured: Boolean(adapter),
    rewarded: rewardedReady || Boolean(adapter?.showRewarded),
    banner: Boolean(adapter?.showBanner),
    interstitial: Boolean(adapter?.showInterstitial)
  };
}

export function setRewardedAdsReady(ready) {
  rewardedReady = Boolean(ready);
}

export function autoConfigureAdMobBridge() {
  const bridge = globalThis.ExpressRushAdMob;
  if (!bridge) return false;
  configureAds({
    showBanner: container => bridge.showBanner?.(container) ?? false,
    showInterstitial: placement => bridge.showInterstitial?.(placement) ?? false,
    showRewarded: placement => bridge.showRewarded?.(placement) ?? false
  });
  setRewardedAdsReady(Boolean(bridge.showRewarded));
  return true;
}

export async function showBannerAd(container) {
  if (!adapter?.showBanner) return { shown: false, reason: "not_configured" };
  const shown = await adapter.showBanner(container);
  return { shown: shown === true, reason: shown === true ? "shown" : "not_shown" };
}

export async function showInterstitialAd(placement) {
  if (!adapter?.showInterstitial) return { shown: false, reason: "not_configured" };
  const shown = await adapter.showInterstitial(placement);
  return { shown: shown === true, reason: shown === true ? "shown" : "not_shown" };
}

export async function showRewardedAd(placement) {
  if (!adapter?.showRewarded) return { completed: false, reason: "not_configured" };
  const completed = await adapter.showRewarded(placement);
  return { completed: completed === true, reason: completed === true ? "completed" : "not_completed" };
}
