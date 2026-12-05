# ImageToPDF — 100% Client-Side Image to PDF Converter

**ImageToPDF** is a production-grade, fast, and privacy-first web application that converts multiple images into a single professional PDF document directly inside the user's browser.

No server uploads. No database tracking. No accounts required. Everything is computed in local browser memory using modern HTML5 Canvas and jsPDF engines.

---

## Key Features

- **Multi-Format Support**: Process JPG, JPEG, PNG, and WEBP images seamlessly.
- **Drag-and-Drop Workflow**: Intuitive hero upload dropzone and dynamic reordering workspace.
- **Image Reordering**: Visual drag handles, drop target previews, and keyboard/touch-friendly directional controls to organize PDF page sequence.
- **Per-Image & Bulk Rotation**: Rotate individual images by 90°, 180°, or 270° or rotate all images simultaneously.
- **Page Size Customization**: Choose standard formats including **A4**, **A3**, **A5**, **Letter**, **Legal**, or preserve **Original Image Size**.
- **Adaptive Orientation**: Auto-detect orientation per page (portrait vs. landscape) or force document-wide orientation.
- **Image Fit Engine**:
  - **Fit to Page**: Entire image remains visible with proportionate scaling.
  - **Fill Page**: Seamless full-page bleed while strictly maintaining aspect ratio (smart crop).
  - **Original Size**: 1:1 pixel-to-millimeter physical dimension preservation.
- **Custom Margins**: None (0mm), Small (5mm), Medium (12mm), or Large (20mm).
- **Resolution & Compression Controls**: Low, Medium, and High presets with memory-safe downscaling to prevent mobile browser crashes on ultra-high-resolution files (e.g., 48MP mobile camera shots).
- **Custom Filename**: Set any desired document title (automatically sanitized with `.pdf` extension).
- **Real-Time Progress Feedback**: Live modal tracking conversion state page-by-page.
- **Automatic & Manual Download**: Immediate local blob download with fallback buttons and preview in browser.
- **Dark Mode**: Persistent dark and light theme toggle with system preference auto-detection.
- **Responsive Layout**: Designed and tested across mobile (320px–425px), tablet (768px), laptop (1024px), and desktop (1440px–1920px).
- **Built-in Sample Generator**: 1-click sample image loader with JPG, PNG, and WEBP formats for testing without external files.

---

## Technology Stack

- **React 19** + **TypeScript**
- **Vite** build system
- **Tailwind CSS v4** styling
- **jsPDF** for client-side PDF document construction
- **Lucide React** for icons
- **HTML5 Canvas API** for rotation, optimization, and memory-safe image scaling
- **Browser File & URL APIs** for fast local object URL handling

---

## Running Locally

### 1. Prerequisites
- Node.js 18+ or 20+
- npm, pnpm, or yarn

### 2. Installation
```bash
git clone <repository-url>
cd imagetopdf
npm install
```

### 3. Development Server
```bash
npm run dev
```
The app will be available at `http://localhost:3000`.

### 4. Production Build
```bash
npm run build
```
Compiled static assets are generated in the `dist/` directory.

---

## Deployment Instructions

Because ImageToPDF is 100% client-side, it deploys anywhere that serves static assets:

### Vercel
1. Import your repository on [Vercel](https://vercel.com).
2. Framework Preset: **Vite**.
3. Build Command: `npm run build`.
4. Output Directory: `dist`.

### Netlify
1. Connect your repository on [Netlify](https://netlify.com).
2. Build command: `npm run build`.
3. Publish directory: `dist`.
4. Add a `_redirects` file with `/*  /index.html  200` for SPA routing if needed.

### Firebase Hosting
1. Install Firebase CLI: `npm install -g firebase-tools`
2. Run `firebase init hosting` and select `dist` as your public directory.
3. Configure as a single-page app: `Yes`.
4. Run `firebase deploy --only hosting`.

### GitHub Pages
1. Set `base: './'` or `base: '/<repo-name>/'` in `vite.config.ts`.
2. Run `npm run build`.
3. Deploy the `dist` folder to the `gh-pages` branch.

---

## Privacy & Security Explanation

- **100% Client-Side Processing**: No images are ever sent across the network.
- **Zero Server Storage**: Your sensitive receipts, invoices, IDs, and private photos are never uploaded or stored anywhere.
- **Browser Memory Isolation**: Canvas operations and jsPDF operations occur entirely in your local browser sandbox.
- **Memory Safety**: Object URLs are revoked when images are deleted or replaced to prevent memory leaks.

---

## License

MIT License © 2026 ImageToPDF.
