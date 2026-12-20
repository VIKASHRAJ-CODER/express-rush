# Express Rush — Endless Adventure

A mobile-first endless runner built with Phaser 3, Vite, and vanilla JavaScript. Run `npm install`, then `npm run dev`; use `npm run build` for a production bundle and `npm test` for progression checks.

## Controls

- **← / →** or **A / D**: switch lanes
- **↑ / Space / W**: jump low barriers
- **↓ / S**: slide under overhead barriers
- **Escape / P**: pause
- On touch screens, swipe to move, jump, or slide, or use the on-screen controls.

Collect coins and timed power-ups (coin magnet, shield, speed boost, double coins, and a one-hit revive), avoid lane hazards, finish missions, earn XP, unlock ten runners and five environments, and upgrade your coin magnet, shield, and coin bonus. Daily login rewards and daily/weekly missions use the browser's UTC date. The leaderboard is local to this browser.

## Save data

Progress is stored in browser `localStorage`. Each successful save keeps the previous save as a rolling backup. Reset requires confirmation and preserves the last save before starting over. Clearing browser storage can still erase both copies.

## Advertising
`src/services/ads.js` provides explicit banner, interstitial, and rewarded-ad adapter hooks. This web build does not ship an AdMob SDK or simulate impressions.

The homepage includes a Google AdSense responsive unit with publisher ID `ca-pub-1336910750426185` and slot ID `9577394330`. AdSense may show blank space until the domain and ad unit are approved and the page is served from the approved site.

Deploy `public/ads.txt` at the website root (for example, `https://example.com/ads.txt`) and verify it in AdSense.

When wrapped as a native app, expose `window.ExpressRushAdMob` with `showBanner(container)`, `showInterstitial(placement)`, and `showRewarded(placement)` methods. The app bridge will be detected automatically. Interstitial ads are limited to every third completed run; rewarded revive, double-coins, and bonus actions are enabled only after a native bridge reports a completed rewarded ad.

## Development

- `npm run dev` — local development server
- `npm run build` — production build
- `npm run preview` — preview the production build
- `npm test` — save validation, progression, mission, and daily reward checks

The game currently has a local high-score board only. Online leaderboards, cloud saves, and purchases need a secure backend and are not represented as working features.
