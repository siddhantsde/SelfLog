---
name: "Selflog — Archival Stationery"
description: "Architectural, sharp-edged editorial stationery design system for Selflog, pairing crisp 1.5px Carbon Black ink borders and 3px flat offset shadows with Warm Archival Stone, Stark White, and four muted pastel tab tints."
---

## Overview

Selflog is a daily discipline and personal life journal built around the tactile clarity of archival index cards and architectural stationery. The interface rejects soft bubbles, gradients, and decorative clutter in favor of sharp rectangular geometry, boxed headers, split-cell bordered rows, and disciplined typographic hierarchy.

- **Personality:** Quiet, disciplined, architectural, editorial.
- **Audience:** Individuals tracking daily habits, vitals, voice-transcribed reflections, and visual memories with intentionality.
- **Style:** Neo-editorial archival minimalism — crisp `1.5px` ink rules, flat `3px` offset drop shadows, zero-to-2px corners, and high-contrast Carbon Black ink on Warm Archival Stone and Stark White paper.

## Colors

The palette pairs neutral archival paper surfaces with Carbon Black ink and four muted pastel tab tints that anchor each primary section of the app.

- **Archival Stone (`#F4F1EA`):** Primary canvas background.
- **Stark White (`#FFFFFF`):** Elevated card, row, and input surfaces.
- **Carbon Black (`#121212`):** Primary ink, `1.5px` borders, active date blocks, and flat offset shadows.
- **Warm Ochre (`#F2C94C`):** Home tab tint, active nav fill, and selected day score highlight.
- **Powder Slate (`#C9DCE8`):** Journal tab tint.
- **Dusty Rose (`#EBC3CC`):** Calendar tab tint.
- **Sage Moss (`#BDD6C2`):** Analytics tab tint, streak badge, completed habit checkboxes, and consistency bars.

```yaml
colors:
  archival-stone: "#F4F1EA"
  stark-white: "#FFFFFF"
  carbon-black: "#121212"
  warm-ochre: "#F2C94C"
  powder-slate: "#C9DCE8"
  dusty-rose: "#EBC3CC"
  sage-moss: "#BDD6C2"
  muted-ink: "#52504C"
  primary: "#121212"
  on-primary: "#FFFFFF"
  surface: "#F4F1EA"
  on-surface: "#121212"
  surface-card: "#FFFFFF"
  on-surface-card: "#121212"
  outline: "#121212"
  outline-subtle: "#D8D3C8"
```

## Typography

Three Google Font families establish clear editorial separation: **Bricolage Grotesque** for bold, tight-tracked headings and body UI; **Instrument Serif** for daily journal chapter titles; and **IBM Plex Mono** (uppercase, crisp `tabular-nums`) for dates, scores, sleep hours, and system tags.

```yaml
typography:
  display-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: 38px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.8px
  display-lg-mobile:
    fontFamily: "Bricolage Grotesque"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.6px
  headline-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Bricolage Grotesque"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.2px
  journal-title:
    fontFamily: "Instrument Serif"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.2px
  journal-title-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Bricolage Grotesque"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Bricolage Grotesque"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-lg:
    fontFamily: "IBM Plex Mono"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.3px
  mono-md:
    fontFamily: "IBM Plex Mono"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.6px
```

## Layout & Spacing

Mobile screens (`390px`) use a single-column architectural flow with `16px–20px` horizontal margins, a pastel-tinted boxed top frame, and a fixed `4`-cell rectangular bottom navigation bar. Desktop (`1440px`) pairs a slim `220px` left sidebar in Stark White with a centered `1060px` max-width workspace on Warm Archival Stone (`48px` generous margins) divided into a `60% / 40%` two-column grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
  desktop-margin: 48px
```

## Elevation & Depth

Depth is strictly mechanical and flat — never blurred or diffused. Every primary card, split-cell row, header badge, and action button uses a `1.5px solid #121212` Carbon Black border paired with a tight, flat `3px 3px 0px #121212` offset shadow. Interactive elements inside a container (such as segmented switches or grid cells) share internal `1.5px solid #121212` dividers without nested shadows.

## Shapes

Sharp rectangular geometry everywhere. All outer cards, buttons, inputs, photo frames, checkboxes, and badges use `0px` to `2px` corners. Rounded pill buttons (`rounded-full`) and bubbly cards (`rounded-xl`, `rounded-2xl`) are strictly forbidden.

```yaml
rounded:
  none: 0px
  DEFAULT: 0px
  sm: 2px
  md: 2px
  lg: 2px
```

## Motion & Micro-interaction

Interactions feel crisp and tactile, like mechanical switches or letterpress stamps. Pressing a shadowed card or button translates it `2px` down-right while collapsing its offset shadow; tab switches and checkmarks settle instantaneously without bounce.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, direct, and grounded — no cheerleading, no buzzwords, no exclamation marks.
- **Formatting:** All system labels, dates, streaks, vitals, and tags render in uppercase `IBM Plex Mono` with `tabular-nums` (`STREAK // 14 DAYS`, `8.5 / SCORE`, `00:34 // TRANSCRIBED`).
- **Editorial Contrast:** Personal journal chapter headlines use `Instrument Serif` in title case (`A Quiet Reset After Work`), paired with concise, realistic first-person reflection copy.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Checkbox** → `@components/checkbox.html` — `checkbox-standard`, `checkbox-group`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **Do** use `1.5px solid #121212` borders and `3px 3px 0px #121212` flat offset shadows on primary cards and split-cell rows.
- **Do** keep corners sharp (`0px` to `2px`) on all containers, buttons, badges, and photo frames.
- **Don't** use `rounded-full`, `rounded-lg`, `rounded-xl`, soft blurred shadows, gradients, or `backdrop-blur`.
- **Don't** add decorative doodles, cursive scribbles, pulsing dots, or cluttered mini-charts.
