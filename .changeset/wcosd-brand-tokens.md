---
"@sdwa/tokens": minor
"@sdwa/components": minor
---

Add the Woodworking Community of San Diego (WCoSD) brand as an **opt-in**
theme (brand identity 3.1). Nothing changes for existing consumers: the
original tokens stay the default. Pass `brand="wcosd"` to `ThemeProvider` or
`AppLayout` (sets `data-brand="wcosd"`, also carried onto Modal/Popover
overlays) to get:

- the sawdust/veneer/redwood/walnut/forest/yakisugi palette mapped onto the
  light/dark semantic tokens, plus `highlight` / `highlight-strong` for
  redwood accents
- Libre Caslon Condensed as `--font-serif`, applied to h1–h3 (dialog and
  popover titles stay sans)

Available regardless of brand: the palette as `--brand-*` variables and
`bg-walnut`, `text-redwood-shade`-style utilities, and the WCoSD logos
(primary, horizontal and crest as SVG, the short version as PNG; light and
dark) as `@sdwa/tokens/logos/*`.
