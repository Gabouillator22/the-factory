# The Factory visual system

## Direction
An independent creator's editing room after dark: practical like a well-used studio, but with the hush and tonal depth of a documentary edit suite. Let the actual ideas, scripts, and footage be the color. The memorable signature is warm editorial type against a deep green-black workspace, with restrained teal used for focus and action.

## Tokens

| Token | Value | Role |
| --- | --- | --- |
| Canvas | `#080B09` | App background |
| Sidebar | `#0A0F0D` | Quiet navigation rail |
| Surface | `#111714` | Main work surfaces |
| Raised | `#19221E` | Popovers, selected and focused controls |
| Forest | `#284C40` | Restrained action/selection color |
| Deep teal | `#173A40` | Studio depth and secondary accent |
| Focus | `#8AB6A3` | Focus rings and primary action emphasis |
| Warm white | `#ECEDE7` | Primary text |
| Supporting | `#A5ADA8` | Secondary text |
| Muted | `#747E78` | Quiet metadata (not for essential instructions) |

Platform identity colors remain unchanged and are used as small marks, never as the general accent.

## Typography
- Manrope for navigation, controls, and body interface text.
- Newsreader for major page titles and occasional editorial moments, not dense utility labels.
- DM Mono only for literal measurements, IDs, and compact data.
- Script reading surfaces favor 16–18px with 1.65–1.75 line height and a 65–75 character measure.

## Layout and materials
- A steady left navigation rail and broad, left-aligned working canvas.
- Fewer, larger work regions; don't nest cards or put every datum in a tile.
- Main editing surfaces are stable, opaque charcoal. Use glass only for floating controls and overlays where depth communicates layering.
- Use thin neutral borders or an elevation shadow, not both by default.
- Warmth comes from useful saved work and real media, not decorative grain or neon.

## Interaction
- Motion answers the user's action: 140–180ms control feedback and 220–300ms drawer transitions.
- Reduced motion removes nonessential transforms and transitions.
- Drawers own their scrolling and contain overscroll.
- Focus is visible, errors state recovery, and status is never color-only.

## Responsive behavior
- Preserve a readable content column and collapse multi-column editing layouts below tablet width.
- Navigation becomes a labeled, keyboard-operable mobile drawer.
- Long titles wrap; script text remains readable without horizontal scrolling.
