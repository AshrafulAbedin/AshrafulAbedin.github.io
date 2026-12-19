---
title: Markdown cheatsheet for this blog
date: 2026-12-19
tags: [meta, reference]
summary: Everything the editor can do. This is a draft, so it only shows up on your machine.
draft: true
---

This post is a **draft**: you see it while running `npm run dev`, but it never appears on the live site. Keep it as a reference, or delete it from the editor.

## Text

**Bold**, *italic*, ~~strikethrough~~, `inline code` and [links](https://github.com/AshrafulAbedin). Links to other sections work too: [jump to embeds](#embeds).

> Quotes look like this.

- bullet lists
- [x] task lists
- [ ] still to do

1. numbered
2. lists

## Code

```python
import torch
model = torch.hub.load("pytorch/vision", "resnet18", weights="DEFAULT")
print(sum(p.numel() for p in model.parameters()))
```

## Tables

| layer | output shape | params |
| :--- | :---: | ---: |
| conv1 | 64×112×112 | 9,408 |
| fc | 1000 | 513,000 |

## Embeds

Drag a file into the editor (or use 📎 attach) and it's copied to `public/blog/<slug>/` and inserted for you. The same `![caption](file)` syntax works for every type:

![A simple pipeline diagram](diagram.svg "Images get a caption when you add a title in quotes")

A CSV file becomes a table:

![Benchmark results](results.csv)

A PDF gets an inline viewer: `![My paper](paper.pdf)`. Videos (`.mp4`, `.webm`) and audio (`.mp3`, `.wav`) play inline. Any other file, such as a `.zip` or `.ipynb`, becomes a download link: `[notebook](analysis.ipynb)`.

---

Set a `cover` image in the editor to show a thumbnail in the post list.
