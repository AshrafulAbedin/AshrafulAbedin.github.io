# ashrafulabedin.github.io

Personal site of **Md. Ashraful Abedin (Fardin)**: Software Engineering student at IUT, working toward AI/ML engineering.

**Live → [ashrafulabedin.github.io](https://ashrafulabedin.github.io)**

[![Preview of the site](.github/preview.png)](https://ashrafulabedin.github.io)

## What's on it

- **Interactive terminal**: the hero is a working shell. Try `help`, `projects`, `open quickplot`, `skills`, `blog` or `sudo hire-me`. Press `/` anywhere to focus it. It has history (↑/↓) and Tab completion.
- **Swipeable projects**: projects come as a card stack. Drag right to like, left to skip, or use the buttons or ← → keys. The last card lists what you liked.
- **Live GitHub feed**: repos, followers and language mix are pulled from the GitHub API on every visit.
- **Blog**: Markdown posts that can embed images, PDFs, CSV tables, video and audio.
- **Who's here?**: a live [TownSquare](https://townsquare.cauenapier.com) scene where visitors on the page see each other, walk around and chat.
- Kraft-paper theme, responsive, keyboard-accessible, and respects `prefers-reduced-motion`.

Built with React, TypeScript and Vite. No UI framework.

## Run it locally

The site lives in [`portfolio/`](portfolio/).

```bash
cd portfolio
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in portfolio/dist
```

## Editing content

Almost everything is in [`portfolio/src/data.ts`](portfolio/src/data.ts): profile, links, projects, skills, education and the TownSquare site key. To add a project, add an object to `projects`. It shows up in the card stack on the next deploy.

## Writing a blog post

Posts are Markdown files in [`portfolio/posts/`](portfolio/posts/). Their files live in `portfolio/public/blog/<slug>/`.

1. Run `npm run dev` and open http://localhost:5173/#/write.
2. Write with the toolbar and live preview. Drag, drop or paste files straight into the text. `Ctrl+S` saves to `posts/<slug>.md`.
3. Untick **draft**, then commit and push.

The editor only exists on the local dev server. The live site has no editor and no way to write, so only someone with push access can publish.

One syntax embeds every file type: `![caption](file)`.

| File | Shows as |
| --- | --- |
| `.png` `.jpg` `.gif` `.webp` `.svg` | image (add `"a title"` for a caption) |
| `.pdf` | inline PDF viewer with open and download links |
| `.csv` `.tsv` | scrollable table |
| `.mp4` `.webm` · `.mp3` `.wav` | video · audio player |
| anything else, written as `[name](file.zip)` | download link |

Front matter fields: `title`, `date`, `tags`, `summary`, `cover`, `draft`. Drafts appear only under `npm run dev`. Files in `public/blog/` are deployed even for drafts, so don't put anything private there.

## Deploying

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds `portfolio/` and publishes it to GitHub Pages. Pages must be set to **Settings → Pages → Source: GitHub Actions**.

## License

© 2027 Md. Ashraful Abedin. All rights reserved.
