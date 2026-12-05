---
name: "Tazaj (طازج) Organic Grocery Design System"
description: "Fresh, organic, and trustworthy Arabic (RTL) design system for a mobile Supermarket & Grocery Delivery app built on sage green and mint pastel tones."
---

## Overview

**Tazaj (طازج)** is a modern Arabic (RTL) Multi-Vendor Supermarket & Grocery Delivery platform supporting customer shopping, Super Admin oversight, and individual Vendor Admin portals. The interface balances crisp white cards (`#FFFFFF`) against a clean cool off-white canvas (`#FAFDFF`), anchored by Deep Navy (`#1B365D`) for primary actions and headers, Rich Ocean Blue (`#005A9C`) for secondary actions and analytics accents, Sky Cyan (`#60C1E5`) for borders and interactive highlights, and Soft Ice Aqua (`#A0E0EF`) for active containers and badge surfaces.

The aesthetic follows **Organic Modern Minimalism**: generous breathing room, soft `12px`–`16px` rounded corners, subtle elevation shadows, and clear typographic hierarchy in Arabic so operators, vendors, and shoppers can scan metrics, inventory, prices, and order statuses effortlessly.

All layouts and components MUST set `dir="rtl"` and `lang="ar"` on the root document, with horizontal flows, navigation tabs, icons, and progress trackers aligned right-to-left.

## Colors

The unified platform palette preserves the exact Color Hunt hexes:
- **Primary (`#1B365D` Deep Navy):** Primary CTAs, active sidebar headers, primary table headers, and key brand anchors.
- **Secondary (`#005A9C` Rich Ocean Blue):** Secondary actions, chart series, links, and accent badges.
- **Soft Accent (`#60C1E5` Sky Cyan):** Borders, active dividers, chart highlights, and delicate focus accents.
- **Aqua Surface (`#A0E0EF` Soft Ice Aqua / `mint-surface` & `aqua-surface`):** Active navigation pills, KPI icon containers, and highlight cards.
- **Background & Cards (`#FAFDFF` & `#FFFFFF`):** Cool off-white app canvas (`surface`) with pure white (`surface-card`) cards, paired with deep slate-navy text (`#181C22`).

```yaml
colors:
  primary: "#1B365D"
  on-primary: "#FFFFFF"
  primary-hover: "#143057"
  primary-deep: "#001B3D"
  secondary: "#005A9C"
  on-secondary: "#FFFFFF"
  soft-accent: "#60C1E5"
  on-soft-accent: "#001F29"
  mint-surface: "#A0E0EF"
  on-mint-surface: "#001F29"
  aqua-surface: "#A0E0EF"
  on-aqua-surface: "#001F29"
  ice-surface: "#DFF4FF"
  on-ice-surface: "#003545"
  surface: "#FAFDFF"
  on-surface: "#181C22"
  on-surface-muted: "#44474E"
  on-surface-subtle: "#5B5E66"
  surface-card: "#FFFFFF"
  on-surface-card: "#181C22"
  surface-subtle: "#EEF0FA"
  outline: "#60C1E5"
  outline-subtle: "#E0E2EC"
  success-container: "#D1EDD3"
  on-success-container: "#092010"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#410002"
  warning-container: "#FEF3C7"
  on-warning-container: "#451A03"
```

## Typography

**Cairo** leads headlines, screen titles, product prices, and action labels with crisp geometric clarity, while **Tajawal** carries product descriptions, metadata, and helper copy for comfortable Arabic reading at small mobile sizes.

- Use `font-headline` (`Cairo`) for headings, titles, prices, and button labels.
- Use `font-body` (`Tajawal`) for descriptions, subtitles, addresses, and navigation labels.
- Apply `tabular-nums` to all prices (`ج.م`), quantities, weights, and order IDs.
- Use `-mobile` variants for any display/headline token above `32px` on mobile viewports.

```yaml
typography:
  display-lg:
    fontFamily: "Cairo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: 0px
  display-lg-mobile:
    fontFamily: "Cairo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Cairo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Cairo"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Cairo"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Cairo"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Cairo"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Tajawal"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Tajawal"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Tajawal"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Cairo"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Cairo"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Cairo"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first `390px` fluid layout with `16px` horizontal page padding (`page-x`) and a `4px` base spacing grid. Product grids use a 2-column CSS Grid (`grid-cols-2 gap-3`) so cards align evenly. Sticky top bars and fixed bottom navigation bars maintain clear `z-index` layering with matching bottom padding on `<main>` so no content is obscured.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 20px
  xl: 24px
  2xl: 32px
  section: 24px
  page-x: 16px
```

## Elevation & Depth

Cards sit on pure white (`surface-card`) against the `#F9FBF9` canvas (`surface`), separated by subtle `1px` `outline-subtle` borders or soft ambient shadows (`0 2px 10px rgba(31, 36, 31, 0.04)`). Avoid heavy drop shadows or glassmorphic blurs; keep surfaces crisp, clean, and organic.

## Shapes

Soft, approachable geometry using `12px` (`md`) for buttons, inputs, and badges, `16px` (`lg`) for product cards, promo banners, and summary containers, and `9999px` (`full`) for category pills, quantity steppers, and quick-add `+` buttons.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are gentle and responsive, using `transform` and `opacity` only. Button presses and `+` cart additions respond in `120ms`, while tab switches and drawer/card reveals settle in `220ms` with smooth deceleration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, helpful, and natural Egyptian/Modern Standard Arabic suited for daily grocery shopping.
- **Currency & Units:** Prices in Egyptian Pounds (`ج.م`), weights in Arabic (`جم`, `كجم`, `لتر`, `مل`, `عبوة`).
- **Action Labels:** Clear Arabic verbs (`إضافة للسلة`, `تأكيد الطلب`, `إعادة الطلب`, `حفظ التعديلات`).
- **Navigation Labels (RTL Right-to-Left):** `الرئيسية`, `الأقسام`, `السلة`, `طلباتي`, `حسابي`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html`: `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html`: `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html`: `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html`: `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html`: `tabs-horizontal`, `tabs-with-icon`
