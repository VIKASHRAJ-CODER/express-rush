const SCRIPT_ID = "google-adsense-script";
let scriptLoaded = false;

export function initializeAdSense() {
  const slot = document.querySelector("#adsense-slot .adsbygoogle");
  if (!slot) return;

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1336910750426185";
    script.onload = () => {
      scriptLoaded = true;
      pushAdUnit(slot);
    };
    document.head.appendChild(script);
  } else if (scriptLoaded || window.adsbygoogle) {
    pushAdUnit(slot);
  }
}

function pushAdUnit(slot) {
  if (slot.dataset.adsenseInitialized === "true") return;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
    slot.dataset.adsenseInitialized = "true";
  } catch (error) {
    console.warn("AdSense could not initialize this ad unit.", error);
  }
}
