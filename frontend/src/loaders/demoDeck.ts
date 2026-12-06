import type { DeckDocument } from '../types/document';
import {
  renderSanitizedMarkdown,
  splitMarkdownIntoSlides,
} from './markdownLoader';

const DEMO_MARKDOWN = `# Welcome to GestureDeck (GD)

Browser-based, gesture-controlled presentation platform for technical talks, placement workshops, and live events.

- **100% Local Processing**: All document rendering and upcoming MediaPipe hand tracking run strictly in your browser.
- **Unified Viewer**: PDF, images, Markdown, HTML, and converted Office decks share one smooth stage.
- **Zero-Touch Control**: Navigate from across the room (keyboard fallback always available).

---

## Phase 1: Viewer & Keyboard Controls

Try navigating this sample deck right now:

| Action | Keys |
| --- | --- |
| Next slide / page | \`ArrowRight\`, \`ArrowDown\`, \`PageDown\`, \`Space\` |
| Previous slide / page | \`ArrowLeft\`, \`ArrowUp\`, \`PageUp\` |
| First / Last page | \`Home\` / \`End\` |
| Zoom In / Out / Reset | \`+\` / \`-\` / \`0\` |
| Toggle Fullscreen | \`F\` (and \`Esc\` to exit) |

---

## Coming in Phases 2–7

1. **Phase 2**: LibreOffice Docker converter for \`.pptx\`, \`.docx\`, \`.xlsx\` + PPTX speaker notes extraction
2. **Phase 3**: MediaPipe Hands local camera & landmark overlay
3. **Phase 4**: Swipe navigation, pinch zoom/pan & laser pointer
4. **Phase 5**: Air-drawing annotations, clear & screen blackout
5. **Phase 6**: Thumbnails, notes panel, timer & second-window Presenter View
6. **Phase 7**: Calibration, sensitivity sliders & offline polish
`;

export function createDemoDeck(): DeckDocument {
  const sections = splitMarkdownIntoSlides(DEMO_MARKDOWN);
  return {
    id: crypto.randomUUID(),
    fileName: 'GestureDeck-Intro.md',
    extension: 'md',
    kind: 'markdown',
    pages: sections.map((section, idx) => ({
      index: idx,
      pageNumber: idx + 1,
      label: `Slide ${idx + 1}`,
      type: 'html',
      sanitizedHtml: renderSanitizedMarkdown(section),
      isolateStyles: false,
    })),
    dispose: () => {},
  };
}

const SIGNBRIDGE_SAMPLE_SLIDES = [
  '# SignBridge\n\nAn AI-Powered Interview Platform for Deaf and Hard-of-Hearing Individuals — **Design Review**\n\nGroup No: 7 · Akash VG, Keerthana Devan, Nithya Manoj, Vaishnav Kesavan',
  '## Contents\n\n1. Introduction & Objective\n2. Scope & Literature Summary\n3. Gap Identified & Problem Statement\n4. Proposed System & Architecture\n5. DFD Levels 0–2, ER Diagram & Use Case\n6. Conclusion & References',
  '## Introduction\n\n- **Communication barriers** can make conventional interviews difficult for deaf and hard-of-hearing candidates.\n- Existing interview environments often lack sufficient real-time support.\n- Motivates accessible, inclusive interview technology.',
  '## Objective\n\n- Real-time ISL to text/speech translation\n- Interviewer speech-to-text for candidates\n- Integrated video platform for real-time communication\n- Automated transcripts for future reference',
  '## Scope\n\n- Job interviews and campus placements\n- Government and corporate hiring\n- Education and skill training\n- Virtual communication platforms',
  '## Literature Summary\n\n- Real-Time Vision-Based ISL Translation (2025) — CNN-LSTM, Transformer, T5\n- INTERACT: AI-Powered XR Platform (2026) — Whisper, MediaPipe, RoBERTa\n- Sign Bridge: Real-Time AI Translator (2026) — WLASL, PHOENIX, MS-ASL',
  '## Gap Identified\n\n- Existing systems often recognize **isolated signs** rather than continuous sentence-level ISL.\n- Limited dataset vocabulary, signer diversity, and regional variation.\n- Recognition accuracy drops with lighting and angle shifts.',
  '## Problem Statement\n\nDeaf and Hard-of-Hearing candidates face communication barriers during interviews because most interviewers do not understand Indian Sign Language (ISL), and existing tools remain fragmented.',
  '## Proposed System\n\n- Real-time bidirectional ISL-to-speech and speech-to-caption translation\n- Continuous sign recognition using MediaPipe and a Transformer model\n- Adaptive calibration for personalized accuracy',
  '## System Architecture\n\nCandidate (ISL video) ↔ SignBridge Web Application ↔ Interviewer (Voice/Text)\n\nBacked by **ISL Translation Module**, **Speech-to-Text Module**, and **Application Backend & Database**.',
  '## DFD Level 0\n\nContext diagram linking **Candidate (DHH)**, **Interviewer**, and **System Administrator** to **SignBridge System 0.0**.',
  '## DFD Level 1\n\nCore processes: `0.1 User Management`, `0.2 Interview Management`, `0.3 Real-time Communication & Translation`, `0.4 Transcript Management`, `0.5 Admin`, `0.6 AI/ML Module`.',
  '## DFD Level 2 — Interview Management\n\n- `0.2.1 Create Interview`\n- `0.2.2 Schedule Interview`\n- `0.2.3 Manage Questions`\n- `0.2.4 Join Interview`',
  '## DFD Level 2 — Real-Time Translation\n\n- `0.3.1 Speech-to-Text`\n- `0.3.2 ISL Recognition`\n- `0.3.3 Translation & Output Generation` → `D3 Predictions`',
  '## DFD Level 2 — Transcript & Session Management\n\n- `0.4.1 Generate Transcript`\n- `0.4.2 Manage Session`\n- `0.4.3 View Transcripts & Reports`',
  '## ER Diagram\n\nEntities: `USERS`, `CANDIDATES`, `INTERVIEWERS`, `ADMINS`, `INTERVIEWS`, `QUESTIONS`, `TRANSCRIPTS`, `RESPONSES`, `PREDICTIONS`, `SIGN_CLASSES`, `MODEL_VERSIONS`.',
  '## Use Case\n\nActors: **Candidate (DHH)**, **Interviewer**, and **System Administrator** collaborating across interview setup, live video translation, and transcript review.',
  '## Conclusion\n\nSignBridge integrates real-time ISL recognition, speech translation, adaptive calibration, and interview transcript workflows into one inclusive platform.',
  '## References\n\n1. Real-Time Vision-Based ISL Translation (IJIRCST, 2025)\n2. INTERACT XR Platform (Open Research Europe, 2026)\n3. Sign Bridge AI Translator (ICIICS, 2026)',
  '# Thank You\n\nReady for questions and live demonstration.',
];

export function createSignBridgeSampleDeck(): DeckDocument {
  return {
    id: crypto.randomUUID(),
    fileName: 'SignBridge-Design-Review-Sample.md',
    extension: 'md',
    kind: 'markdown',
    pages: SIGNBRIDGE_SAMPLE_SLIDES.map((section, idx) => ({
      index: idx,
      pageNumber: idx + 1,
      label: `Slide ${idx + 1}`,
      type: 'html',
      sanitizedHtml: renderSanitizedMarkdown(section),
      isolateStyles: false,
    })),
    dispose: () => {},
  };
}
