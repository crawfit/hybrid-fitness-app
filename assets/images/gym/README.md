# Gym cover images (placeholders)

`gym-barbell.jpg`, `gym-dumbbells.jpg` and `gym-kettlebells.jpg` are **generated placeholders**
(canvas render, `node scripts/make-gym-images.js`), not photographs. The network in the build
sandbox can't reach stock-photo hosts, so these stand in until real photos are added.

To swap in real photos: drop royalty-free / licensed images over these files with the **same names**
(landscape, ~1200×800, JPG). The UI puts a dark gradient over them, so any gym photo works.
Mapping (see `gymPhotoFor` in `src/components/covers.tsx`):

- `gym-barbell.jpg` — lower body / strength days
- `gym-dumbbells.jpg` — upper body, push/pull, arms
- `gym-kettlebells.jpg` — full body, power, Hyrox, conditioning
