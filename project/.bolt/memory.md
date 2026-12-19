# Project memory

## Product intent & audience

- PCMatch (rebranded UI as "RigCheck" per user mockups): web app to check PC hardware compatibility, compare components (CPU, GPU, motherboard) within a budget, and save builds.
- Audience: gamers, students, enthusiasts building/upgrading PCs who want to avoid compatibility and budget mistakes.
- Screens: Home (hero + banner to reopen saved build), Comparison page (search, filters, three comparison cards), Result page (compatibility table + budget block), dedicated "Збережені збірки" screen.
- Core flow: pick parts → budget total → client-side compatibility check → save to localStorage; saved builds persist after reload.

## Brand personality & voice

- UI copy in Ukrainian; targets Ukrainian users, prices in UAH; sample parts: Ryzen 5 5600, RTX 4060, B550M.
- Friendly, practical, enthusiast tone.

## Visual design & UX direction

- Design language per user-provided mockups: light background, blue primary palette, wide white cards with rounded corners, "RigCheck"-style logo and navigation.
- Comparison screen: search input, filters, component cards.
- Result screen: comparison table with compatibility status per component plus a separate budget total block.
- Mobile (375px): single-column stacking, full-width action buttons ("Обрати деталі", "Перевірити сумісність", "Зберегти збірку"), burger menu.
- Home includes a photo/visual block; home banner reopens saved build report.

## Decisions, constraints & rationale

- Stack: Vite + React (JSX), Tailwind, lucide-react icons; no extra UI packages unless required (see `.bolt/prompt`).
- UI restyled to match user-supplied mockups while keeping component selection, compatibility logic, and localStorage persistence unchanged.
- Compatibility checks client-side: socket match, memory type, PCIe.
- Builds persisted in localStorage only (no backend/auth); dedicated saved-builds screen added during redesign.
- Production build verified passing after redesign.

## Open questions & assumptions

- Parts data is a small hardcoded sample set; source of a fuller component catalog is undecided.
- Assumed single saved build slot in localStorage; multiple saved builds unconfirmed (mockups showed four saved-build states — full multi-build support may be needed).
- Visual redesign inferred from mockups; user has not yet confirmed the result in preview.