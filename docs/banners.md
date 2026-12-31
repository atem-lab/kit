# Banners

The folder `banners/` is in the repo only: a tag's download leaves it out.

Two frames of obsidian chosen by eye (and one of them with the logo) (2026-12-10) for LinkedIn's covers, kept as they were drawn rather than drawn
again: a frame of the field depends on the GPU, so a file is the only way to keep the one chosen. Both are the same
recipe at two sizes:

- `linkedin-company.png`: a company page's cover (1128 × 191), drawn at 2112 × 358 CSS px, 2 canvas px each → 4224 × 716.
- `linkedin-personal.png`: a personal profile's cover (1584 × 396), drawn at 2376 × 594 CSS px → 4752 × 1188.
- `linkedin-personal-logo.png`: the same turned 180° (its calm side to the lower right) and ATEM's logo (`logo.png`,
  trimmed to its ink) set there: 15 % of the width, its right and bottom edges 11 % of the height in.

The recipe: `obsidian(canvas, { theme: 'dark', calm: 0, density: 0.6, scale: 1.5, brightness: 0.95, adapt: false })`
at the field's time 40 (`at(40)`), with the stone's colour taken further than obsidian takes it: in its stone shader the
field's colour is mixed in at 0.7 (obsidian: 0.55), then the highlight's saturation × 1.3 and its light × 1.1. Those
three are not options of `obsidian.js`; they were changed in a copy for these files.
