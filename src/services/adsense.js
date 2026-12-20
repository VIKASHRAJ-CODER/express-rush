export function initializeAdSense() {
  const slot = document.querySelector("#adsense-slot .adsbygoogle");
  if (!slot || slot.dataset.adsenseInitialized === "true") return;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
    slot.dataset.adsenseInitialized = "true";
  } catch (error) {
    console.warn("AdSense could not initialize this ad unit.", error);
  }
}
