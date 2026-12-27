DROP YOUR OWN PHOTOS & VIDEOS HERE LATER
========================================

All media slots on the website are intentionally empty placeholders right now.
When your assets are ready:

1. Put your files inside this folder:
   - Cover image (4:5):         public/media/designs/<slug>.webp  (or .jpg / .png)
   - Card hover video (4:5):    public/media/designs/<slug>.mp4
   - 3D opening video (9:16):   public/media/designs/<slug>-opening.mp4

2. Point the design to those files in src/designs.js:
   media: {
     cover: '/media/designs/crimson-seal.webp',
     video: '/media/designs/crimson-seal.mp4',
     opening: '/media/designs/crimson-seal-opening.mp4',
   }

3. Open /admin#designs to flip designs from "Coming soon" to "Live".
