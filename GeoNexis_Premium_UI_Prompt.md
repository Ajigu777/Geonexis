# Prompt: Premium UI/UX and Motion Upgrade for GeoNexis Academy

Attach your `geonexis-site` folder, logo and screens PDF, then paste everything below.

---

## Role

Act as a senior product designer and creative front-end developer. Upgrade the existing GeoNexis Academy website to a premium, distinctive, production-ready standard.

**Tagline:** Code the Earth. Shape the Future.

## Do not break

- Stack stays HTML, CSS, vanilla JavaScript (ES modules) and Supabase, with no build step.
- Keep all database calls, security rules, routes and the manual approval flow: register, code, pay, upload receipt, admin approves, WhatsApp link.
- Keep the logo unchanged. Do not invent fees, dates, testimonials, statistics or partners.

## Design direction: "Living Atlas"

The site should feel like a beautifully made modern atlas.

- **Colours:** navy `#0F1521`, cyan `#20B9D2`, gold `#D9B653`, off-white `#F5F7FA`. Cyan and gold are text colours on navy only.
- **Type:** Space Grotesk for headings, Manrope for body. Large, confident hero type with a fluid `clamp()` scale.
- **Motifs:** contour lines, coordinate grids, map layers and route paths, used with restraint.
- **Layout:** editorial and asymmetric, with a 12-column grid and 8px spacing. Avoid rows of identical cards.
- **Images:** use sharp, full-size originals. List any image that needs replacing.

## Motion

Libraries, loaded from jsDelivr with exact pinned versions that are at least two weeks old: **Lenis** (smooth scroll) and **GSAP with ScrollTrigger**. Drive both from one animation loop.

| Where | Animation |
|---|---|
| First load | Headline reveals line by line, then button and globe (under 1.2s, never blocking) |
| Hero | Rotating globe with orbit paths; subtle pointer tilt on desktop |
| Categories | Numbered list with image preview on hover and focus |
| Introduction | Map layers separate as you scroll |
| Learning journey | A route line draws itself between the five stages |
| Course cards | Gentle image zoom and lift |
| Buttons and links | Quick 150–250ms feedback |
| Registration | Smooth step progress and a clear success moment |

Rules:

- Animate only `transform`, `opacity` and SVG strokes.
- With `prefers-reduced-motion`, turn off Lenis, parallax and reveals and show all content.
- Content must be visible if an animation library fails to load.
- On phones: native touch scrolling, no pointer effects, lighter globe, no long pinned sections.
- Admin pages get no smooth scrolling or decorative motion.
- Database content loads late, so refresh ScrollTrigger after it renders.

## Quality bar

- Design at 360, 768, 1280 and 1440px wide.
- WCAG AA contrast, keyboard navigation, visible focus, touch targets of at least 44px.
- Polished loading, empty, error and success states.
- Targets on mobile: LCP under 2.5s, CLS under 0.1, INP under 200ms.
- Compress images to WebP or AVIF, lazy-load below the fold, and pause the globe when off screen.

## Process

1. Audit the current site and list the ten most important weaknesses.
2. Define the design system (colours, type, spacing, components, motion timings).
3. Redesign **only the homepage**, desktop and mobile. Stop and wait for my approval.
4. Apply it to the other public pages, then the admin pages.
5. After each stage, test the registration and approval flow, reduced motion and a phone width. Report what you tested and what you could not.
