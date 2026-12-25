# BingePulse Design System (Liquid Glass Amber)

## 1. Color & Contrast
- **Canvas:** `#0D0E13` (dark) / `#F6F7FA` (light)
- **Primary accent:** System Amber `#FF9F0A`
- **Surfaces:** three-tier Liquid Glass cards with hairline borders
- **On-amber text:** dark ink for WCAG-friendly contrast on amber fills

## 2. Typography
- **UI:** Inter (`400–800`) with tabular numerals
- **Technical metadata:** JetBrains Mono for `S01E03` codes and counters
- **Icons:** Material Symbols Rounded, subset via Google Fonts `icon_names`

## 3. Layout
- **Mobile nav:** Shows, Movies, Discover, Schedule, Profile with `viewport-fit=cover` and safe-area padding
- **Desktop nav:** left rail plus floating search header
- **Show pages:** progress and next episode first, then seasons, then overview/cast
- **Touch targets:** primary controls are at least 44px
- **Inputs:** 16px to avoid iOS zoom

## 4. Motion & Performance
- Mobile blur is lighter than desktop glass
- Hero images use TMDB `w780` rather than original backdrops
- PWA orientation is unlocked; the service worker caches shell routes and posters
