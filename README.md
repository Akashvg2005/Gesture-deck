# GestureDeck (GD)

> **Live App:** https://akashvg2005.github.io/Gesture-deck/

A browser-based, touch-free, local-first presentation platform controlled by hand gestures, head tilt, and mobile touch — designed for technical talks, classrooms, workshops, and live event hosting.

## Key Features

- **Unified Page Viewer**: Every supported document format converts into an ordered list of pages rendered inside one fullscreen-capable stage.
- **100% Local & Offline-Ready**: MediaPipe Hands WASM + `hand_landmarker.task`, `pdf.js` worker, and a production Service Worker are bundled locally. **No video frames or documents are ever uploaded to the cloud.**
- **Office & PPTX Notes Conversion**: Lightweight Node + LibreOffice headless Docker service converts `.pptx`, `.ppt`, `.odp`, `.docx`, `.doc`, and `.odt` to PDF while extracting PPTX speaker notes per slide.
- **Dual-Window Presenter View**: Syncs current slide, next slide, editable speaker notes, and elapsed timer over `BroadcastChannel` (`?mode=presenter`).
- **Calibration & Keyboard Fallback**: Every gesture has a keyboard shortcut, sensitivity sliders, configurable mappings, and persistent `localStorage` settings.

---

## Supported Document Types

| Category | Extensions | Rendering Pipeline |
| --- | --- | --- |
| PDF | `.pdf` | Local `pdf.js` HiDPI canvas |
| PowerPoint | `.pptx`, `.ppt`, `.odp` | Local LibreOffice converter → PDF + PPTX speaker notes |
| Word | `.docx`, `.doc`, `.odt` | Local LibreOffice converter → PDF |
| Spreadsheets | `.xlsx`, `.csv` | Local browser parser (each sheet rendered as its own page) |
| Markdown & Text | `.md`, `.markdown`, `.txt` | Sanitized `marked` + `DOMPurify` (optional `---` slide splits) |
| Images | `.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.webp` | Local object URL image stage |
| Video | `.mp4`, `.webm` | Single video stage with gesture & keyboard play/pause |
| HTML | `.html`, `.htm` | `DOMPurify`-sanitized Shadow-DOM isolated stage |

Unsupported file types display a clear error banner without crashing the app.

---

## Gestures & Keyboard Fallbacks

All gestures enforce a confidence threshold (default `72%`), `700 ms` default cooldown, and 5-frame temporal smoothing (plus stationary hold checks) to prevent false triggers while speaking.

| Gesture | Default Action | Keyboard / Mouse Fallback |
| --- | --- | --- |
| **Right Hand Pinch → Raise Index → Touch Thumb** | Next slide | `ArrowRight`, `ArrowDown`, `PageDown`, `Space` |
| **Left Hand Pinch → Raise Index → Touch Thumb** | Previous slide | `ArrowLeft`, `ArrowUp`, `PageUp` |
| **Face: Head Tilt Right (0.5s)** | Next slide | `ArrowRight` |
| **Face: Head Tilt Left (0.5s)** | Previous slide | `ArrowLeft` |
| **Two-Hand Pinch Spread / Contract** | Zoom In (`spread apart`) & Zoom Out (`bring together`) + pan (`0.5×–3.5×`) | Scroll wheel / `+` / `-` / `0` / double-click |
| **One-Hand Pinch Drag (when zoomed)** | Pan around zoomed slide | Drag slide when zoomed |
| **Index Finger Up (1 Finger)** | On-screen Mouse Pointer (0.8s hover to click controls) | Mouse cursor |
| **Draw Pose (2 Fingers Up)** | Air-draw with Sidebar Toolkit (Pen, Marker, Highlighter, Brush) | `D` (draw), `K` (toolkit), `Z` (undo) |
| **Three Fingers Up** | Selective Air Eraser | `E` |
| **Open Palm (after Draw)** | Stop drawing | `D` / `Esc` |
| **Face: Double Blink** *(or Fist 1s)* | Clear drawings on current slide | `C` |
| **Face: Raise Eyebrows (0.5s)** | Toggle presenter timer | Click Timer |
| **Swipe Up** | Toggle Thumbnail strip | `T` |
| — | Speaker Notes / Presenter View / Fullscreen | `N` · `P` · `F` · `L` (letterbox) · `Esc` |

---

## Project Structure

```text
GestureDeck/
├── package.json                 # Root workspace scripts
├── docker-compose.yml           # Runs the LibreOffice converter service
├── converter/                   # Node + Express + LibreOffice headless service
│   ├── Dockerfile
│   └── src/
│       ├── server.js            # /health, /convert, /notes endpoints
│       ├── libreoffice.js       # Isolated soffice --headless PDF conversion
│       └── pptxNotes.js         # OOXML PPTX speaker notes extractor
└── frontend/                    # React + Vite + TypeScript client
    ├── public/
    │   ├── sw.js                # Offline Service Worker
    │   └── mediapipe/           # Local WASM runtime + hand_landmarker.task
    └── src/
        ├── types/               # DeckDocument & GestureSettings types
        ├── loaders/             # PDF, Office, Spreadsheet, Image, Video, MD, HTML
        ├── gesture/             # MediaPipe tracker, 5-frame smoother & classifier
        ├── annotations/         # Normalized stroke types
        ├── presenter/           # BroadcastChannel sync & elapsed time helpers
        ├── settings/            # localStorage persistence
        └── components/          # DropZone, DeckViewer, PresenterWindow, CalibrationModal, etc.
```

---

## Setup & Running Locally

### 1. Frontend (Development)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge.

### 2. Office Converter Service (for `.pptx`, `.ppt`, `.odp`, `.docx`, `.doc`, `.odt`)

**Recommended (Docker):**

```bash
docker compose up --build
```

The converter listens on `http://localhost:3001` (`GET /health` checks LibreOffice availability).

**Without Docker (requires LibreOffice `soffice` installed locally):**

```bash
cd converter
npm install
npm start
```

### 3. Production & Offline Mode

```bash
npm run build
npm --prefix frontend run preview
```

After the first load in Chrome or Edge, the bundled Service Worker (`sw.js`) uses network-first navigation and caches MediaPipe WASM/model files so GestureDeck continues working offline (note: `.pptx`/`.docx` conversion still requires a reachable converter service).

---

## Deploying as a Public Product

### 1. Create & Push the Git Repository

```bash
git init
git add .
git commit -m "Initial GestureDeck release"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

GitHub Actions workflows included:
- [`.github/workflows/ci.yml`](.github/workflows/ci.yml): Runs frontend tests + TypeScript/Vite build, converter tests, and validates the `converter/Dockerfile` build on every push/PR.
- [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml): Automatically deploys `frontend/dist` to **GitHub Pages** on pushes to `main` (enable **Settings → Pages → Source: GitHub Actions** in your repo).

### 2. Deploy the Office Converter (for `.pptx`, `.docx`, `.odt`)

Host `converter/Dockerfile` on any container platform (Cloud Run, Fly.io, Railway, Render, or Docker + Caddy/Nginx) with at least **1–2 GB RAM** and env vars from [`converter/.env.example`](converter/.env.example):

```env
ALLOWED_ORIGIN=https://<your-frontend-domain>
MAX_UPLOAD_MB=50
RATE_LIMIT_MAX=30
MAX_CONCURRENT_CONVERSIONS=2
```

Then set `VITE_CONVERTER_URL=https://convert.yourdomain.com` in your frontend host (Cloudflare Pages, Vercel, Netlify, or GitHub repo Variables for Pages). If using a root custom domain on GitHub Pages, also set `VITE_BASE_PATH=/`.

---

## Browser Support & Known Limits

- **Supported (Primary)**: **Google Chrome** and **Microsoft Edge** (desktop) — full support for WebGL/WASM MediaPipe Hands, `getUserMedia`, `BroadcastChannel`, Fullscreen API, and local Service Workers.
- **Webcam Security Context**: Browsers restrict `navigator.mediaDevices.getUserMedia` to `https://` or `http://localhost` / `127.0.0.1`. Opening over plain `http://<lan-ip>` will block camera access.
- **Firefox**: Works for document viewing, `BroadcastChannel`, and keyboard controls, though MediaPipe GPU WebGL delegate performance may vary (falls back to CPU delegate automatically).
- **Safari / iOS**: `requestFullscreen()` on non-video elements is restricted on iPhone Safari, and multi-window `BroadcastChannel` popups may be blocked or suspended in mobile browsers. Desktop Chrome or Edge is recommended for live talks.

---

## Verification & Test Checklist

### Automated Tests

```bash
npm --prefix converter test
npm --prefix frontend test
npm run build
```

### Manual Acceptance Checklist

- [ ] **PDF & PPTX Parity**: Open a 10-page `.pdf` and a 10-slide `.pptx` (with converter running); verify both render identically and advance smoothly with Swipe Left/Right and `ArrowRight`/`ArrowLeft`.
- [ ] **All Document Types**: Open `.pdf`, `.pptx`, `.docx`, `.xlsx` (verify each sheet is 1 page), `.csv`, `.md`, `.txt`, `.png`/`.svg`, `.mp4`/`.webm`, and `.html`; verify an unsupported file (e.g. `.zip`) displays a clear error message.
- [ ] **Privacy Default**: Click **Start Gestures** in the viewer and confirm the camera preview remains **hidden by default** until toggled on, with the local-tracking privacy indicator visible.
- [ ] **Calibration & Persistence**: Open **Calibrate & Settings**, select a camera, toggle landmarks, adjust swipe/pinch sliders, remap a gesture, reload the page, and confirm settings persist from `localStorage`.
- [ ] **Gestures & False-Trigger Check**: Speak naturally for 5 minutes in front of the webcam without performing intentional swipes/holds; verify false triggers remain under 1 per 5 minutes.
- [ ] **Annotations & Blackout**: Hold `Index + Middle` (or press `D`) to draw, show `Open Palm` to stop drawing, hold `Fist` 1s (or `C`) to clear, and hold `Open Palm` 1s (or `B`) to toggle blackout.
- [ ] **Presenter View Sync**: Click the Presenter View button (`ExternalLink` icon); verify current slide, next slide, editable speaker notes (including extracted PPTX notes), and elapsed timer (`T` or Thumbs Up) stay synced across both windows.
- [ ] **Offline Mode**: Build and serve `preview`, load once, disable Wi-Fi / DevTools Offline mode, reload, and verify PDF, Markdown, Image, Spreadsheet, and MediaPipe gesture tracking still run with zero network errors.
