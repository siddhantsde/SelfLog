---
name: "SelfLog"
description: "Tactile paper-and-ink design system for Dusk, a Private Life Book & Night Journal with warm pastel header bands, lifted cream sheets, and crisp 1.25px charcoal outlines."
---

## Overview

Dusk is a private, calming night journal and life book designed for quiet end-of-day reflection. Its visual language pairs tactile, warm cream stationery with ultra-crisp 1.25px charcoal ink outlines, matte pastel header bands, and generous breathing room—evoking an editorial hardcover notebook without visual clutter or heavy shadows.

## Colors

The palette anchors on Warm Cream Paper (`#FDFBF7`) and Pure White (`#FFFFFF`) cards framed by Charcoal Ink (`#1F1D1B`). Warm Apricot Dusk (`#F7C59F`), Soft Sage (`#C5E3D3`), and Butter (`#FBE29D`) distinguish top header bands across screens, while Muted Terracotta (`#E88D67`) highlights the primary voice-capture action. Soft Lavender (`#DDD4EE`) and Soft Blush (`#F5C6C2`) are reserved for subtle memory and mood surfaces.

```yaml
colors:
  warm-apricot: "#F7C59F"
  cream-paper: "#FDFBF7"
  pure-white: "#FFFFFF"
  terracotta: "#E88D67"
  charcoal: "#1F1D1B"
  butter: "#FBE29D"
  soft-sage: "#C5E3D3"
  soft-lavender: "#DDD4EE"
  soft-blush: "#F5C6C2"
  surface: "#FDFBF7"
  on-surface: "#1F1D1B"
  on-surface-muted: "#615E5B"
  surface-card: "#FFFFFF"
  outline: "#1F1D1B"
  outline-subtle: "#CBC5C2"
  primary: "#1F1D1B"
  on-primary: "#FFFFFF"
  sidebar-cream: "#F8F4EC"
  night-bg: "#141312"
  night-card: "#1E1C1A"
  night-border: "#34302C"
  night-text: "#F3EFE9"
  night-text-muted: "#A8A199"
  night-peach: "#E89976"
  night-header: "#231E1A"
```

## Typography

Dusk pairs **Instrument Serif** for daily chapter headings and editorial review titles with **Plus Jakarta Sans** for dates, calendar numerals, tags, buttons, and journal body text. Every numeric date, duration, and page count uses `tabular-nums` for clean vertical alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Serif"
    fontSize: 26px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Instrument Serif"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0.4px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 21px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

Built for a 390px mobile viewport using a **Split Header-to-Sheet** architecture. A colored top band holds the status bar, centered uppercase screen title, and contextual header control (calendar strip, view switch, or search pill). Beneath it, a full-width Warm Cream Paper sheet (`#FDFBF7`) with `28px` top corners rises cleanly, padded at `20px` horizontally with `16px` vertical rhythm between cards and generous bottom clearance (`104px`) for the floating Butter pill navigation bar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  page-margin: 20px
```

## Elevation & Depth

Dusk uses **flat, crisp 1.25px charcoal outlines (`#1F1D1B`)** with **zero heavy drop shadows**. Hierarchy is established through surface contrast (tinted header bands vs. `#FDFBF7` cream paper vs. `#FFFFFF` pure white cards) and clean hairline borders.

## Shapes

Generous, friendly rounded geometry softens the crisp ink outlines: `28px` top corners on the lifted cream sheet, `20px` (`rounded-lg`) on all primary cards, `12px` (`rounded-DEFAULT`) on photo thumbnails and calendar day tiles, and `9999px` (`rounded-full`) on pills, checkboxes, progress tracks, and the floating bottom navigation bar.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel calm, deliberate, and tactile—like turning a heavy cotton page or pressing a mechanical fountain pen. State transitions are brisk and quiet with zero decorative looping animations.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Dusk speaks in a quiet, unhurried, reflective voice—never pushy, gamified, or clinical.

- **Tone of voice:** Calm, intimate, grounded. Avoid streak pressure, exclamation marks, or productivity jargon.
- **Capitalisation:** Uppercase tracked headers for top-level screen titles (`TODAY`, `LIFE BOOK`, `INSIGHTS`); sentence case for prompts, insights, and actions.
- **Dates & numbers:** Short 3-letter weekdays (`MON`–`SUN`) and two-digit day numerals (`15`–`21`), tabular numerals for durations (`0:48`) and page counts (`42 pages`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
