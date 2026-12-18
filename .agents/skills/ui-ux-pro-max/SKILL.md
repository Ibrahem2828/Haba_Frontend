---
name: ui-ux-pro-max
description: Review and design Haba Roman Arabic Android React Native screens, accessibility, hierarchy, feedback and visual consistency.
---

# UI UX Pro Max · Haba Roman
Project-specific guidance edition adapted from https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.
The upstream Python search engine and full data library are not bundled. Apply the rules below directly.

Read assets/brand/tokens.json and packages/ui/theme.json before designing.
Check the staff and customer variants separately. Keep authentication and device stores isolated.
Start with the task and screen states. Prioritize the common action, then exceptions and account settings.
Use RTL flow with stable numeric fields, legible currency, and text labels for financial actions.
Do not change permissions, pricing, checkout or idempotency behavior for visual reasons.
Use Pressable with labels, pressed and busy states. Target at least 48dp with 8dp spacing.
Test focus and TalkBack, keyboard occlusion, long Arabic labels, 320dp width, font scaling,
empty lists, retries, offline mode and disabled actions. Measure contrast and check both Android exports.
Report missing device evidence explicitly.

## Extracted native guidance
- `color-contrast` - Minimum 4.5:1 ratio for normal text (large text 3:1); Material Design
- `keyboard-nav` - Tab order matches visual order; full keyboard support (Apple HIG)
- `skip-links` - Skip to main content for keyboard users
- `keyboard-shortcuts` - Preserve system and a11y shortcuts; offer keyboard alternatives for drag-and-drop (Apple HIG)
- `focus-not-obscured` - Sticky UI, overlays, and banners must not hide the keyboard-focused control (WCAG 2.2 AA)
- `focus-appearance` - Verify focus indicator area and 3:1 state contrast; visible focus alone is not enough (WCAG 2.2 AAA)
- `dragging-alternative` - Every author-controlled drag action needs a single-pointer and keyboard alternative (WCAG 2.2 AA)
- `touch-target-size` - Min 44×44pt (Apple) / 48×48dp (Material); extend hit area beyond visual bounds if needed
- `touch-spacing` - Minimum 8px/8dp gap between touch targets (Apple HIG, MD)
- `loading-buttons` - Disable button during async operations; show spinner or progress
- `safe-area-awareness` - Keep primary touch targets away from notch, Dynamic Island, gesture bar and screen edges
- `platform-adaptive` - Respect platform idioms (iOS HIG vs Material): navigation, controls, typography, motion
- `dark-mode-pairing` - Design light/dark variants together to keep brand, contrast, and style consistent
- `spacing-scale` - Use 4pt/8dp incremental spacing system (Material Design)
- `touch-density` - Keep component spacing comfortable for touch: not cramped, not causing mis-taps
- `visual-hierarchy` - Establish hierarchy via size, spacing, contrast — not color alone
- `compact-label-overflow` - Choose badge, status tag, filter chip, or removable value from its semantics; keep essential labels available and disclose unavoidable truncation to pointer and keyboard users
- `line-height` - Use 1.5-1.75 for body text
- `contrast-readability` - Darker text on light backgrounds (e.g. slate-900 on white)
- `color-dark-mode` - Dark mode uses desaturated / lighter tonal variants, not inverted colors; test contrast separately (HIG, MD)
- `letter-spacing` - Respect default letter-spacing per platform; avoid tight tracking on body text (HIG, MD)
- `input-type-keyboard` - Use semantic input types (email, tel, number) to trigger the correct mobile keyboard (HIG, MD)
- `contrast-feedback` - Error and success state colors must meet 4.5:1 contrast ratio (WCAG, MD)
- `touch-target-chart` - Interactive chart elements (points, segments) must have ≥44pt tap area or expand on touch (Apple HIG)
- `contrast-data` - Data lines/bars vs background ≥3:1; data text labels ≥4.5:1 (WCAG)
- `tooltip-keyboard` - Tooltip content must be keyboard-reachable and not rely on hover alone (WCAG)
- `axis-readability` - Axis ticks must not be cramped; maintain readable spacing, auto-skip on small screens
- `gridline-subtle` - Grid lines should be low-contrast (e.g. gray-200) so they don't compete with data
- `focusable-elements` - Interactive chart elements (points, bars, slices) must be keyboard-navigable (WCAG)
- `map-keyboard-no-drag` - Arrow keys pan, +/- zoom, markers focusable, zoom buttons and search or coordinate input so no drag is required (WCAG)

## License
MIT License

Copyright (c) 2024 Next Level Builder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
