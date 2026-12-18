# BingePulse Design System (`Cinema Crimson & Ice` — 2027 Editorial Bento)

**Stitch Project:** `BingePulse 2027 Editorial Cinema` (`projects/9396503635207366441`)  
**Design System Asset:** `assets/8448310048891545377`

## 1. Color & Contrast Philosophy
- **Canvas:** Deep Obsidian `#050507` (Dark) / Cool Alabaster `#F6F7FA` (Light)
- **Surfaces (3-tier elevation):**
  - Lowest: `#08090D` / `#FFFFFF`
  - Default Card: `#0D0E13` / `#FFFFFF` with 1px hairline border `rgba(255,255,255,0.10)` / `rgba(15,17,23,0.14)`
  - Elevated Bento / Pill: `#141720` / `#F1F3F8`
- **Primary Brand Accent (Crimson):** `#E11D48` (with `#FFFFFF` text for ≥ 4.7:1 WCAG AA button contrast)
- **Secondary Accent (Ice Sky):** `#38BDF8` (Dark) / `#0369A1` (Light, ≥ 5.9:1 AA contrast)

## 2. Typography Scale
- **Display Headlines (`font-display`):** `Syne` (`600`, `700`, `800`) — used strictly for page titles, hero titles, and editorial headings.
- **UI & Geometric Numerals (`font-sans`):** `Plus Jakarta Sans` (`400–800`) with `tabular-nums` — used for all body copy, action pills, and KPI stat numerals (never use wide `Syne` on KPI numbers).
- **Technical Metadata (`font-mono-tech`):** `JetBrains Mono` (`500`, `600`, `700`) — used for `S01 · E03` episode codes, runtimes, and counters.

## 3. Spatial & Layout Rules
- **8pt Grid & Container Queries:** Cards use `@container` queries so grids adapt cleanly from `390px` mobile to `1440px+` desktop.
- **Home `/` Bento:** 12-column hero row pairing `Up Next` Cinema Stage (`xl:col-span-8`) with an `Airing This Week` Mini-Schedule Bento (`xl:col-span-4`), followed by `More In Your Queue` (`@container` cards with `⋯` quick-action menu).
- **Show Detail `/show/[id]`:** Full-bleed atmospheric backdrop header, unified `h-11 rounded-full` action bar, sticky tracking sidebar (`Progress`, `Binge Pacer`, `Show Rating`, `Watch Providers`), and **Horizontal Season Pill Tabs + Full-Width Episode Cards** on desktop.
- **Profile `/profile`:** Centered `max-w-5xl` asymmetric 12-column Bento Telemetry grid (`Time Spent Watching` + `Episodes/Movies KPIs` + compact `12-Week Activity Heatmap` + `Top Genres & Milestones`).
