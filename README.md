# Building Orbit Scrubber (React + Tailwind + Lucide)

A simple React web app for scrubbing through building photos from all angles by grabbing/dragging with a mouse or swiping on touchscreens.

## How to Add Your Building Images

Place any number of images (`.png`, `.jpg`, `.jpeg`, `.webp`, `.avif`, `.gif`, `.svg`) directly inside `src/images/`.
They are automatically discovered, sorted naturally by filename (e.g., `1.jpg`, `2.jpg`, ..., `10.jpg`), and scrubbed smoothly across all angles regardless of how many images you add.

## Run Locally

```bash
npm install
npm run dev
```

## Build for Production

```bash
npm run build
```
