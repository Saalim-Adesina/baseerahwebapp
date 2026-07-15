# Baseerah — Style Guide & Rule Book

A reference for typography, color, components, and visual conventions used across the application. All colors are defined as HSL design tokens in `src/index.css` and consumed via Tailwind semantic classes (`bg-background`, `text-foreground`, etc.). **Never hardcode color values in components.**

---

## 1. Brand & Philosophy

- **Aesthetic:** Linear-inspired minimalism. Editorial calm with neon accents.
- **Mood:** Confident, analytical, modern fintech / VC tooling.
- **Defaults:** Dark mode is the canonical experience; light mode is fully supported.
- **Corners:** Square-leaning. Base radius `0.375rem` (6px). Avoid pills except for badges/dots.
- **Density:** Compact but breathable. 14px base body, generous line-height for readability.
- **Motion:** Subtle, purposeful. Accordion ease-out 200ms. No bouncy or decorative motion.

---

## 2. Typography

### 2.1 Font Families
| Role | Family | Stack |
|------|--------|-------|
| Body / UI (primary) | **Geist** | `'Geist', -apple-system, BlinkMacSystemFont, system-ui, sans-serif` |
| Tailwind `font-sans` | **Inter** | `Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif` |
| Mono / code | system mono | `ui-monospace, SFMono-Regular, Menlo, monospace` |

> Geist is the default applied on `body`. Use `font-sans` (Inter) for marketing/long-form text where preferred. **Never introduce a serif** unless explicitly approved.

### 2.2 Weights
- 300 Light — rare, large display only
- 400 Regular — body
- 500 Medium — headings (default), emphasized labels
- 600 Semibold — buttons, key metrics
- 700 Bold — sparingly, for hero numerals

### 2.3 Type Scale
| Token | Size | Line height | Usage |
|-------|------|-------------|-------|
| `text-2xs` | 11px / 0.6875rem | 1rem | Micro labels, tag chips |
| `text-xs` | 12px | 1rem | Captions, metadata, table secondary |
| `text-sm` | 14px | 1.25rem | **Default body**, form fields, buttons |
| `text-base` | 16px | 1.5rem | Long-form reading |
| `text-lg` | 18px | 1.75rem | Section subheads |
| `text-xl` | 20px | 1.75rem | Card titles |
| `text-2xl` | 24px | 2rem | Page H2 |
| `text-3xl` | 30px | 2.25rem | Page H1 |
| `text-4xl`+ | 36px+ | tight | Marketing hero only |

### 2.4 Heading Rules
- All `h1`–`h6` use `font-medium` + `tracking-tight` by default.
- One `<h1>` per page (SEO).
- Headings use `text-foreground`. Subheadings use `text-muted-foreground`.
- Numerical metrics: `font-semibold` or `font-bold`, `tabular-nums` for alignment.

### 2.5 Text Color Tokens
| Use | Class |
|-----|-------|
| Primary text | `text-foreground` |
| Secondary / helper | `text-muted-foreground` |
| Inverse on dark surfaces | `text-background` |
| Destructive / error | `text-destructive` |
| Link / accent | `text-primary` |

---

## 3. Color System

All colors live in `src/index.css` as HSL triplets and are mapped through `tailwind.config.ts`. Use semantic tokens, **never** raw hex or `bg-white` / `text-black`.

### 3.1 Core Palette — Light Mode
| Token | HSL | Hex (approx) | Purpose |
|-------|-----|--------------|---------|
| `--background` | `0 0% 100%` | `#FFFFFF` | App background |
| `--foreground` | `0 0% 9%` | `#171717` | Default text |
| `--card` | `0 0% 100%` | `#FFFFFF` | Card surface |
| `--popover` | `0 0% 100%` | `#FFFFFF` | Floating surfaces |
| `--primary` | `164 43% 63%` | `#7BC9AE` | Brand mint — CTAs, focus, accent |
| `--primary-foreground` | `0 0% 9%` | `#171717` | Text on primary |
| `--secondary` | `0 0% 96%` | `#F5F5F5` | Subtle surface |
| `--muted` | `0 0% 96%` | `#F5F5F5` | Inactive surface |
| `--muted-foreground` | `0 0% 45%` | `#737373` | Secondary text |
| `--accent` | `0 0% 96%` | `#F5F5F5` | Hover surface |
| `--border` | `0 0% 90%` | `#E5E5E5` | Dividers, inputs |
| `--input` | `0 0% 90%` | `#E5E5E5` | Input border |
| `--ring` | `164 43% 63%` | `#7BC9AE` | Focus ring |

### 3.2 Core Palette — Dark Mode (canonical)
| Token | HSL | Hex (approx) | Purpose |
|-------|-----|--------------|---------|
| `--background` | `240 6% 6%` | `#0F0F11` | App background |
| `html.dark` body bg | `240 6% 4%` | `#0A0A0B` | Page outer |
| `--foreground` | `0 0% 90%` | `#E5E5E5` | Default text |
| `--card` | `240 5% 9%` | `#161618` | Cards |
| `--popover` | `240 5% 9%` | `#161618` | Menus, dialogs |
| `--primary` | `164 43% 63%` | `#7BC9AE` | Brand mint (unchanged) |
| `--secondary` / `--muted` / `--accent` | `240 4% 14%` | `#222226` | Surfaces |
| `--muted-foreground` | `0 0% 50%` | `#808080` | Secondary text |
| `--border` / `--input` | `240 4% 26%` | `#41414A` | Dividers |
| `--ring` | `164 43% 63%` | `#7BC9AE` | Focus ring |

### 3.3 Semantic / Status Colors
| Token | Light HSL | Dark HSL | Use |
|-------|-----------|----------|-----|
| `--destructive` | `345 72% 51%` | `345 90% 60%` | Errors, destructive actions |
| `--success` | `142 70% 40%` | `145 100% 50%` (neon) | Success, positive deltas |
| `--warning` | `38 92% 50%` | `38 100% 55%` | Warnings, attention |
| `--info` | `199 89% 48%` | `199 100% 55%` | Informational |

### 3.4 Severity Scale (Bug / Risk)
| Token | Light | Dark | Label |
|-------|-------|------|-------|
| `--severity-critical` | `345 72% 51%` | `345 90% 60%` | Critical |
| `--severity-high` | `25 95% 53%` | `25 100% 58%` | High |
| `--severity-medium` | `38 92% 50%` | `38 100% 55%` | Medium |
| `--severity-low` | `142 70% 40%` | `145 100% 50%` | Low |

Render via `text-severity-{level}` / `bg-severity-{level}`.

### 3.5 Sidebar Tokens
Dedicated tokens to keep the sidebar visually separable from main content:
`--sidebar-background`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-accent`, `--sidebar-border`, `--sidebar-ring`.

### 3.6 Color Rules
1. **Never** use `bg-white`, `bg-black`, `text-white`, `text-black`, or hex literals in components.
2. Primary mint is the **only** brand accent. Avoid introducing new hues without adding a token.
3. Use status colors only for their semantic meaning — never decoratively.
4. Maintain ≥ 4.5:1 contrast for body text, ≥ 3:1 for large text/icons.
5. Hover states: shift to `*/90` opacity (`hover:bg-foreground/90`) or `bg-accent`.
6. Focus: always visible — `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`.

---

## 4. Spacing, Layout & Grid

### 4.1 Spacing Scale (Tailwind defaults)
Use multiples of 4px: `1=4px, 2=8px, 3=12px, 4=16px, 6=24px, 8=32px, 12=48px, 16=64px`.

### 4.2 Layout Rules
- **Container:** `container mx-auto`, padded `2rem`, max width `1400px` at `2xl`.
- **Page padding:** `px-4 md:px-6 lg:px-8`.
- **Section vertical rhythm:** `py-12 md:py-16 lg:py-24` for marketing; `py-6` inside app shells.
- **Card padding:** `p-4` compact, `p-6` default, `p-8` hero.
- **Gap:** `gap-2` for chips, `gap-4` for grids, `gap-6` for sections.

### 4.3 Breakpoints
| Token | Min width | Use |
|-------|-----------|-----|
| `sm` | 640px | Phone landscape |
| `md` | **768px** | **Sidebar collapse / nav switch** |
| `lg` | 1024px | Desktop |
| `xl` | 1280px | Wide desktop |
| `2xl` | 1400px | Container cap |

**Mobile-first.** Always design at 375px first, then layer `md:` and `lg:` modifiers. Touch targets ≥ 44×44 px.

---

## 5. Borders, Radius, Shadows

### 5.1 Radius
- `--radius: 0.375rem` (6px) base.
- `rounded-sm` 2px • `rounded-md` 4px • `rounded-lg` 6px • `rounded-full` for dots/avatars/badges only.
- Default to **square-leaning** — large pill shapes are off-brand.

### 5.2 Borders
- 1px hairline using `border-border`.
- Inputs: `border border-input`.
- Emphasized: `border-foreground/40`.
- Avoid double borders; use single hairlines + spacing for separation.

### 5.3 Shadows
- Prefer **borders + surfaces** over shadows (Linear aesthetic).
- Allowed: `shadow-sm` for floating popovers, `shadow-lg` for toasts/dialogs.
- No colored shadows except neon glows on charts (see §8).

---

## 6. Components — Conventions

### 6.1 Buttons (`src/components/ui/button.tsx`)
| Variant | Style | When |
|---------|-------|------|
| `default` | `bg-foreground text-background` | Primary action |
| `outline` | `border border-foreground/40` → invert on hover | Secondary action |
| `secondary` | `bg-secondary` | Tertiary, in-card |
| `ghost` | transparent → `bg-accent` on hover | Toolbar, icon button |
| `destructive` | `bg-destructive` | Delete / irreversible |
| `link` | underline on hover | Inline link button |

Sizes: `sm` 36px • `default` 40px • `lg` 44px • `icon` 40×40. Always include `focus-visible` ring. Use `asChild` to wrap `<Link>`.

### 6.2 Inputs / Forms
- Height `h-10`, radius `rounded-md`, base font `text-base md:text-sm` (prevents iOS zoom).
- Always pair with `<Label>` (`text-sm font-medium`).
- Errors: `text-destructive` helper text under field; do not color the border red.
- Required fields: append `*` in label, never as placeholder.

### 6.3 Cards
- Surface `bg-card text-card-foreground`, hairline `border-border`, radius `rounded-lg`, padding `p-6`.
- Title `text-lg font-medium`, description `text-sm text-muted-foreground`.
- Avoid nesting cards inside cards.

### 6.4 Badges
- Pill `rounded-full px-2.5 py-0.5 text-xs font-medium`.
- Status badges use a 8×8 dot (`h-2 w-2 rounded-full`) + label.

### 6.5 Dialog / Sheet / Drawer
- Dialog: centered, max `max-w-lg`, `bg-popover`.
- Sheet: slide-in for filters/details, full height.
- Drawer: mobile-only modal pattern.
- Always include accessible title + close button; lock body scroll.

### 6.6 Tables
- Header: `text-xs uppercase tracking-wide text-muted-foreground`, sticky on scroll containers.
- Rows: hover `bg-accent/50`, divide via `border-b border-border`.
- Numeric columns right-aligned with `tabular-nums`.

### 6.7 Toasts (Sonner)
- Position bottom-right desktop, top-center mobile.
- Surface `bg-background border-border shadow-lg`.
- Max 3 stacked. Auto-dismiss 4s; errors persist until dismissed.

### 6.8 Progress
- `h-4 rounded-full bg-secondary` track, `bg-primary` indicator.
- Always pair with a numeric label for accessibility.

### 6.9 Sidebar / Navigation
- Uses dedicated `--sidebar-*` tokens.
- Collapsible at `< md`. Hamburger toggle, off-canvas slide.
- Active item: `bg-sidebar-accent text-sidebar-accent-foreground` + 2px left accent bar in `--sidebar-primary`.

---

## 7. Iconography

- **Library:** `lucide-react`. No mixed icon sets.
- **Default size:** 16px (`size-4`) inline; 20px (`size-5`) standalone; 24px (`size-6`) navigation.
- **Stroke:** 1.5–2 px (Lucide default).
- **Color:** `currentColor` — inherits from parent text token.
- Icons in buttons: `[&_svg]:size-4 [&_svg]:shrink-0`, gap `gap-2`.
- Decorative icons get `aria-hidden="true"`. Meaningful icons need `aria-label`.

---

## 8. Charts & Data Viz

- Library: **Recharts v3** via shared wrappers in `components/ui/chart.tsx` (`ChartContainer`, `ChartTooltipContent`, `ChartLegendContent`).
- Custom tooltip content must use `TooltipContentProps<TooltipValueType, string>`.
- Custom legend content must use `DefaultLegendContentProps` payload typing (`LegendPayload[]`).
- Do not rely on v2-era internal props/state patterns (for example `activeIndex`-driven internals or undocumented tooltip payload mutations).
- `accessibilityLayer` is enabled by default in v3; keep keyboard navigation and focus behavior intact unless a chart has a documented reason to opt out.
- Rendering order matters in v3: if an element must appear on top, render it later instead of relying on CSS `z-index` hacks.
- Palette: brand mint `--primary`, with neon supporting hues from status tokens.
- Grid lines: `stroke="hsl(var(--border))"` at 0.5 opacity.
- Tooltips: `bg-popover border-border rounded-md p-3 text-xs`.
- Axes: `text-xs text-muted-foreground`, `tabular-nums`.
- **Neon style:** soft glow filter on lines/areas, no 3D, no gradients beyond a single subtle fill.
- Always provide a legend if more than one series; otherwise inline label.

---

## 9. Imagery & Logo

- Brand mark: 3D isometric logo via React Three Fiber on landing; flat 2D mark elsewhere.
- Logo clear-space: ≥ logo height around all sides.
- Photos: muted, desaturated; never apply mint tint overlays.
- Use `next/image`-style `loading="lazy"` for non-hero images.

---

## 10. Motion

- Durations: 150ms (micro), 200ms (default), 300ms (modals), 500ms+ only for hero reveals.
- Easing: `ease-out` for enter, `ease-in` for exit, `ease-in-out` for moves.
- Defined keyframes: `accordion-down/up` (200ms ease-out).
- Respect `prefers-reduced-motion`: disable non-essential animation.

---

## 11. Accessibility

- All interactive elements keyboard reachable, visible focus ring.
- Color is never the sole signal — pair with icon or text.
- Form labels always present (visually or via `sr-only`).
- Maintain semantic landmarks: `<header> <nav> <main> <footer>`.
- ARIA only when native HTML can't express intent.

---

## 12. Code & Token Hygiene

**Do**
- Use semantic Tailwind tokens (`bg-card`, `text-foreground`, `border-border`).
- Add new tokens to `index.css` + `tailwind.config.ts` if a new color is truly needed.
- Co-locate component variants with `cva` (see `button.tsx`).

**Don't**
- Hardcode hex / rgb in JSX or CSS.
- Use `bg-white`, `text-black`, `bg-gray-500`, etc.
- Introduce new fonts without updating this guide.
- Mix radius styles within a single screen.

---

## 13. SEO & Document Defaults

- One `<h1>` per route, keyword in first 60 chars of `<title>`.
- Meta description ≤ 160 chars.
- Alt text on every meaningful `<img>`.
- Responsive viewport meta required.
- JSON-LD structured data where applicable.

---

_Last updated: 2026-05-14_
