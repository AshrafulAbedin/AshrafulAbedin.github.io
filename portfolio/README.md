# ashrafulabedin.github.io

Personal portfolio of **Md. Ashraful Abedin**: React + TypeScript + Vite, terminal-themed, deployed on GitHub Pages.

Live: https://ashrafulabedin.github.io

## Features
- Interactive terminal in the hero (`help`, `projects`, `open quickplot`, `skills`, `contact`, `resume`, `goto <section>`, `sudo hire-me` …). Press **/** anywhere to focus it. It has history (↑/↓) and Tab completion.
- Featured projects with live visuals, plus a "building now" section for ongoing work
- **Live GitHub section**: repos, followers and language mix are fetched from the GitHub API on every visit
- Responsive, keyboard-accessible, respects `prefers-reduced-motion`

## Edit content
Everything lives in **`src/data.ts`**: profile, links, projects, skills, education. To add a project, add an object to `projects`. Set `status: 'ongoing'` to put it under "building now".

Resume: drop `resume.pdf` into `public/` and set `profile.resume = '/resume.pdf'`.

## Blog
Posts are Markdown files in **`posts/`**. Their images and files live in **`public/blog/<slug>/`**.

**Writing:** run `npm run dev` and open http://localhost:5173/#/write. The editor has a toolbar, live preview, and drag & drop or paste for files. `Ctrl+S` saves straight to `posts/<slug>.md`.

**Publishing:** commit and push. The editor and its save API only exist on your local dev server. The live site has neither, so nobody else can write.

Embedding uses one syntax for every file type: `![caption](file)`.
| file | renders as |
| --- | --- |
| `.png .jpg .gif .webp .svg` | image (add `"a title"` for a caption) |
| `.pdf` | inline PDF viewer with open/download links |
| `.csv .tsv` | scrollable table |
| `.mp4 .webm` / `.mp3 .wav` | video / audio player |
| anything else, as `[name](file.zip)` | download link |

Front matter fields: `title`, `date`, `tags`, `summary`, `cover`, `draft`. Drafts show only under `npm run dev`. Their files in `public/blog/` are still deployed, so don't put anything private there.

## Run locally
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Deploy
Every push to `main` triggers `.github/workflows/deploy.yml` (at the repo root), which builds the site and publishes it to GitHub Pages.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
