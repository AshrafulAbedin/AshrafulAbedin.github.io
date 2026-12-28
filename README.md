# ashrafulabedin.github.io

Personal site of **Md. Ashraful Abedin (Fardin)**: Software Engineering student at IUT, working toward AI/ML engineering.

**Live → [ashrafulabedin.github.io](https://ashrafulabedin.github.io)**

[![Preview of the site](.github/preview.png)](https://ashrafulabedin.github.io)

## What's on it

- **Interactive terminal**: the hero is a working shell. Try `help`, `projects`, `open quickplot`, `skills`, `blog` or `sudo hire-me`. Press `/` anywhere to focus it. It has history (↑/↓) and Tab completion.
- **Swipeable projects**: projects come as a card stack. Drag right to like, left to skip, or use the buttons or ← → keys. The last card lists what you liked.
- **Chill**: a small hand-drawn place to hang out. `F` uses things and picks them up, `E` aims a shot or calls Kitty the cat. Catch fish at the pond for Kitty or the grill, milk the cows at RJS's Farm (coffee needs milk), keep both in the fridge, ride Moyna the horse, water the garden, or go upstairs for table tennis, a nap and a library that opens the blog. Visitors see each other live, can set a name and can chat. Messages last a few seconds and are never stored.
- **Slip box**: anyone can leave a private note with their name on it.
- **Blog**: Markdown posts that can embed images, PDFs, CSV tables, video, audio and YouTube.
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

Almost everything is in [`portfolio/src/data.ts`](portfolio/src/data.ts): profile, links, projects, skills, education and the Supabase settings. To add a project, add an object to `projects`. It shows up in the card stack on the next deploy.

## Turning on live visitors and the slip box

Both need a free [Supabase](https://supabase.com) project. Until then, visitors can't see each other and the slip box opens an email instead.

1. Create a project.
2. Open **SQL Editor**, paste [`portfolio/supabase/setup.sql`](portfolio/supabase/setup.sql) and run it.
3. Copy the project URL and the **publishable** key (or the older `anon` key) into `backend` in [`portfolio/src/data.ts`](portfolio/src/data.ts). Both are safe to publish. Never use the secret or `service_role` key.
4. Commit and push.

Read your slips in Supabase under **Table Editor → slips**. Visitors can add slips but can't read them.

## Writing a blog post

**On the live site:** open [`/#/write`](https://ashrafulabedin.github.io/#/write). The first time, it asks for a GitHub token: a fine-grained one, limited to this repo, with **Contents: Read and write**. **Publish** commits the post and the site updates in about a minute.

**On your computer:** run `npm run dev`, open http://localhost:5173/#/write, publish, then commit and push.

The date is filled in on the day you publish. Drag, drop or paste files straight into the text. Drafts stay off the site, but the files are visible in this public repo.

Posts are saved as Markdown in [`portfolio/posts/`](portfolio/posts/), and their files in `portfolio/public/blog/<slug>/`.

One syntax embeds every file type: `![caption](file)`.

| File | Shows as |
| --- | --- |
| `.png` `.jpg` `.gif` `.webp` `.svg` | image (add `"a title"` for a caption) |
| `.pdf` | inline PDF viewer with open and download links |
| `.csv` `.tsv` | scrollable table |
| `.mp4` `.webm` · `.mp3` `.wav` | video · audio player |
| a YouTube link | video player |
| anything else, written as `[name](file.zip)` | download link |

Front matter fields: `title`, `date`, `tags`, `summary`, `cover`, `draft`. Files in `public/blog/` are deployed even for drafts, so don't put anything private there.

## Deploying

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds `portfolio/` and publishes it to GitHub Pages. Pages must be set to **Settings → Pages → Source: GitHub Actions**.

## License

© 2027 Md. Ashraful Abedin. All rights reserved.
