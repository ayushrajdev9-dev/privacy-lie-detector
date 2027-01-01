# Design System — Privacy Lie-Detector

## Visual World

**Swiss Transit Status Board** — Prussian navy top navigation rail paired with a cool slate ground, crisp white hairline-bordered boards, tabular numerals, and high-contrast signal pills. Every Privacy Policy claim and observed background tracker behaves like a live route status: promised stop versus actual destination.

## Color Tokens

| Token | Value | Role |
|---|---|---|
| `--rail-bg` | `#0F2942` | Prussian navy top rail, primary action buttons, focus rings, text selection |
| `--ground` | `#EEF2F6` | Cool slate page ground |
| `--surface` | `#FFFFFF` | Primary board and ledger surface |
| `--surface-subtle` | `#F8FAFC` | Table headers and supporting evidence items |
| `--border` | `#CBD5E1` | Hairline 1px board and row dividers |
| `--border-strong` | `#94A3B8` | Input borders and scrollbar thumb |
| `--ink` | `#0F172A` | Primary body and heading ink |
| `--ink-muted` | `#475569` | Secondary labels and metadata |
| `--signal-lie` | `#DC2626` | Contradiction / lie accent |
| `--signal-lie-bg` | `#FEE2E2` | Lie pill and error banner fill |
| `--signal-lie-ink` | `#991B1B` | High-contrast lie text |
| `--signal-warn` | `#B45309` | Loophole / moderate warning ink |
| `--signal-warn-bg` | `#FEF3C7` | Loophole pill fill |
| `--signal-pass` | `#059669` | Verified pass accent |
| `--signal-pass-bg` | `#D1FAE5` | Pass pill fill |
| `--signal-pass-ink` | `#065F46` | High-contrast pass text |

## Typography & Density

- **UI Sans:** `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- **Tabular Numerals:** `font-variant-numeric: tabular-nums` on Truth Score, grade pills, and telemetry counts.
- **Domain Tags:** `ui-monospace, SFMono-Regular, Menlo, monospace` at `11px` for observed third-party domains.

## Layout & Signature Component

- **Top Rail (`.rail`):** Full-width `#0F2942` bar with shield emblem, mode switcher (`Website URL`, `App / APK`, `Manual Paste`), and `AI Settings`.
- **Verdict Band (`.verdict-band`):** Horizontal summary pairing grade/lie pills and plain-English verdict on the left with the `0–100` Truth Score on the right.
- **Promise vs. Reality Route Ledger (`.ledger-table`):** 4-column comparison table (`Status` | `Promised in Policy` | `Route →` | `Observed in Code`) showing both violated promises (`LIE`) and verified promises (`PASS`).
- **Supporting Evidence Grid (`.evidence-grid`):** 2-column grid for Active Trackers & Fingerprinting and Dark Patterns & Fine-Print Loopholes.
