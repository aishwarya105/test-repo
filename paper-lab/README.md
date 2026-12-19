# Paper Lab

A study app for getting into AI research. It's one HTML file (`index.html`) and runs as a Claude artifact, so the same link works on desktop and in the Claude mobile app.

- **Path**: a map of 33 landmark papers (backprop 1986 → DeepSeek-R1 2025), showing which paper builds on which, with progress per track, plus a **Latest advances** feed (Claude web search for the last few months' notable papers).
- **Read**: read the PDF inside the app (pdf.js). Choose the file once; it's stored with the artifact's assets so it opens on every device, and the app remembers your page. Select text to explain it, get an analogy or quote it in your notes; "Explain this page" sends the page text to the tutor.
- **Each paper** has an overview (summary, why it matters, an analogy, key ideas, glossary), links to the arXiv page, PDF and HTML, and a reading status and pin.
- **Simulate**: 7 interactive demos: optimiser race, neural-net trainer, self-attention heatmap, next-token sampling, word vectors, diffusion noise, compute-optimal scaling.
- **Code**: Python with numpy in the browser (Pyodide). Starter code for every paper; your edits are saved. `plot(...)` draws line charts.
- **Ask Claude**: tutor with one-tap prompts (analogy, explain simply, key equation, quiz, limitations, what next), paste a passage, save answers to notes.
- **Notes**: per-paper notes that autosave, plus a searchable view of all notes.
- **Later work**: for every paper, a curated list (147 entries) of papers that improved on it, challenged or refuted it, explained it or replaced it, plus "Find newer work" (Claude web search). Pin any of them into your library.

Storage: inside Claude the library syncs per user through the artifact database (`data/users/<id>/<paperId>`). Opened as a plain file, it falls back to `localStorage`.
