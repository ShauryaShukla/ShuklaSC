# Shaurya Shukla, portfolio

Plain HTML, CSS and JavaScript with no build step, published by GitHub Pages from `main` at https://shauryashukla.github.io/ShuklaSC/

| File | What it is |
| --- | --- |
| `index.html` | The whole site. Each `<section class="tab">` is one tab: home, projects, experience, about, resume, contact. Edit the words here. |
| `site.css` | The look. Colors, type sizes and spacing are named at the top. |
| `site.js` | The tabs, the water on the painting, the side rail, the walk along the About painting, the picture viewer and 3D on request. Without it the site is one long page. |
| `Shaurya-Shukla-Resume.pdf` | The resume on the Resume tab. `images/resume-page.webp` is a picture of it, so replace both together. |
| `shaurya-shukla.vcf` | The contact that "Save my contact" downloads. |
| `images/`, `images/small/` | Photos, and a 640-pixel-wide copy of each for small screens and thumbnails. |
| `models/` | The Fusion models, loaded only when someone presses "Turn it in 3D". |
| `office.html`, `office/` | The 3D office. It works, but the site does not link to it. Its computer shows `index.html`. |

## Changing things

- **A photo:** save it in `images/`, save a 640-pixel-wide copy with the same name in `images/small/`, then change the name in `index.html`.
- **A project:** copy one `<article class="job">` block, change its `id` and its `data-stop` (the name on the side rail), and add a line for it to the list under "Projects". Its round painting is `images/pad-<id>.webp`.
- **An About photo:** each one says where it hangs: `--x` across, `--y` down, `--w` how wide. The painting is 100 tall.
- **Preview:** open `index.html` in VS Code with the Live Server extension and press **Go Live**.
- **Publish:** commit and push to `main`. The live site updates a minute or two later.
