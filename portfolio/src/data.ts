// ─────────────────────────────────────────────────────────────
//  Everything you'd want to edit lives in this one file.
//  Add a project → push → the site updates. No other file needed.
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: 'Md. Ashraful Abedin',
  alias: 'GarconXD',
  githubUser: 'AshrafulAbedin',
  location: 'Dhaka, Bangladesh',
  email: 'ashraful11@iut-dhaka.edu',
  openTo: 'Open to remote roles',
  // Resume: put resume.pdf in /public and it will be served at /resume.pdf.
  // Until then this points at your Google Doc (set its sharing to "Anyone with the link").
  resume: 'https://docs.google.com/document/d/1zn8CdZiTJAG-9LjveKLlX1xewFp7sSpcp8VeO6P9pqY/view',
  roles: [
    'Aspiring AI/ML Engineer',
    'Software Engineering @ IUT',
    'Competitive programmer (C++)',
    'System design · DevOps · MLOps',
    'Arch Linux user, btw',
  ],
  bio: [
    'Software Engineering undergrad at the Islamic University of Technology who likes real-world problems and cost-effective solutions.',
    'Working toward AI/ML engineering — currently building computer-vision systems for Bangla sign language and driver safety, on top of a competitive-programming background in C++.',
  ],
}

export type Link = { label: string; href: string; icon: IconName; handle: string }
export type IconName =
  | 'github' | 'linkedin' | 'leetcode' | 'medium' | 'devto' | 'x' | 'mail' | 'external' | 'file'

export const socials: Link[] = [
  { label: 'GitHub', href: 'https://github.com/AshrafulAbedin', icon: 'github', handle: 'AshrafulAbedin' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/md-ashraful-abedin-3b653b1a9/', icon: 'linkedin', handle: 'md-ashraful-abedin' },
  { label: 'LeetCode', href: 'https://leetcode.com/u/Nameis_Abedin/', icon: 'leetcode', handle: 'Nameis_Abedin' },
  { label: 'Medium', href: 'https://medium.com/@asrafulfardin', icon: 'medium', handle: '@asrafulfardin' },
  { label: 'Dev.to', href: 'https://dev.to/asraful_fardin_d63ee6854e', icon: 'devto', handle: 'asraful_fardin' },
  { label: 'X', href: 'https://x.com/AlRijalwlj', icon: 'x', handle: '@AlRijalwlj' },
]

export type Project = {
  id: string
  name: string
  tagline: string
  status: 'shipped' | 'ongoing'
  stage?: string
  description: string
  highlights: string[]
  tech: string[]
  repo?: string
  demo?: string
  context?: string
  preview: string[] // a few lines drawn in the card's mini terminal
}

export const projects: Project[] = [
  {
    id: 'quickplot',
    name: 'QuickPlot',
    tagline: 'Real-time 2D & 3D math graphing in the browser',
    status: 'shipped',
    context: 'SWE 4404 · Software Project Lab II · team of 3',
    description:
      'Type an expression and it renders instantly — curves on a DPR-aware canvas, surfaces in WebGL. A pnpm monorepo of three Vite apps sharing framework-free math packages.',
    highlights: [
      'Own expression parser → evaluator → renderer pipeline (Cartesian, polar, parametric, implicit)',
      'Roots, extrema and intersections; auto-detected parameter sliders with animation',
      '3D surfaces with orbit controls via Three.js; JSON/CSV point-cloud import',
      'Firebase auth + Supabase-backed workspaces, shareable state via URL hash',
    ],
    tech: ['React', 'TypeScript', 'Vite', 'Three.js', 'Supabase', 'Firebase', 'pnpm'],
    repo: 'https://github.com/AshrafulAbedin/QuickPlot',
    preview: ["> y = sin(x) * e^(-x/4)", "  ✓ parsed · 2,048 samples · roots at π, 2π, 3π", "  --- dy/dx overlay"],
  },
  {
    id: 'typedrift',
    name: 'TypeDrift',
    tagline: 'Offline-first typing trainer for the terminal',
    status: 'shipped',
    context: 'C++ · TUI',
    description:
      'A distraction-free typing trainer for developers who never leave the terminal. Zero web overhead, fully offline, and every byte of data stays on your machine.',
    highlights: [
      'Live WPM and accuracy engine with colour-coded keystroke feedback',
      'Local user profiles protected with custom password hashing',
      'Persistent session history and an on-disk local leaderboard',
      'Randomised word engine, difficulty tiers and game modes',
    ],
    tech: ['C++', 'TUI', 'Linux', 'macOS'],
    repo: 'https://github.com/AshrafulAbedin/TypeDrift',
    preview: ['$ ./typedrift --mode classic', '  profile: fardin · difficulty: hard', ''],
  },
  {
    id: 'bdsl',
    name: 'Sign Language Translator',
    tagline: 'Two-way Bangladeshi Sign Language ↔ Bangla',
    status: 'ongoing',
    stage: 'Prototype in progress',
    context: 'Team of 5',
    description:
      'A camera reads BdSL gestures and turns them into Bangla text and speech — and back again — for people in Bangladesh who cannot speak. Prototype first, then field testing with the Deaf community.',
    highlights: [
      'Gesture recognition from camera frames (computer vision)',
      'Sign → Bangla text / speech and Bangla → sign',
      'English as a first milestone, then Bangla',
    ],
    tech: ['Python', 'Computer Vision', 'Deep Learning', 'Flutter'],
    preview: ['[cam0] 30 fps · hand landmarks: 21', '  gesture → "ধন্যবাদ"', '  conf 0.93 · tts ▶'],
  },
  {
    id: 'drowsiness',
    name: 'Drowsiness Detector',
    tagline: 'Driver monitoring that fuses camera + pressure sensors',
    status: 'ongoing',
    stage: 'Monitoring UI in design',
    description:
      'Watches the driver through a camera and steering-wheel / pedal pressure sensors, and raises an alert before fatigue becomes an accident.',
    highlights: [
      'Eye / face cues from a live camera feed',
      'Steering and pedal pressure as a second signal',
      'Escalating driver alerts on a monitoring dashboard',
    ],
    tech: ['Python', 'OpenCV', 'Sensors', 'Flutter'],
    preview: ['EAR 0.18 ↓  blink 410ms', 'grip L 32% · R 28%', '⚠ fatigue score 0.81 → ALERT'],
  },
]

export const skills: { group: string; items: string[] }[] = [
  { group: 'languages', items: ['C++', 'Python', 'Java', 'C', 'C#', 'TypeScript', 'JavaScript', 'Dart'] },
  { group: 'ml & data', items: ['NumPy', 'Pandas', 'Scikit-learn', 'TensorFlow', 'Matplotlib', 'Seaborn', 'Jupyter'] },
  { group: 'web & backend', items: ['React', 'FastAPI', 'Django', 'Flutter', 'HTML', 'CSS'] },
  { group: 'data stores', items: ['PostgreSQL', 'PL/pgSQL', 'MongoDB', 'Supabase'] },
  { group: 'tools & ops', items: ['Git', 'GitHub', 'Docker', 'Linux (Arch, Ubuntu, Kali)', 'Neovim', 'VS Code'] },
]

export const journey: { when: string; title: string; place: string; note?: string }[] = [
  { when: '2023 — now', title: 'B.Sc. in Software Engineering', place: 'Islamic University of Technology (IUT), Gazipur', note: 'Dept. of Computer Science & Engineering · Member, IUT Computer Society' },
  { when: '2021 — 2023', title: 'Higher Secondary Certificate', place: 'Rajuk Uttara Model College, Dhaka', note: 'GPA 5.00 · College Prefect' },
]

export const spokenLanguages = 'Bengali (native) · English (fluent) · French (elementary)'

// TownSquare: a live shared scene where visitors walk around and chat (https://townsquare.cauenapier.com).
// Register your site there, then copy the siteKey (and the per-site stylesheet URL, if the snippet has one) from the snippet.
// While siteKey is empty the section stays hidden on the live site.
export const townSquare = {
  serverOrigin: 'https://townsquare.cauenapier.com',
  siteKey: 'site_b7Pi-PWldNPtWLgS',
  siteCss: 'https://townsquare.cauenapier.com/api/sites/site_b7Pi-PWldNPtWLgS/style.css',
}
