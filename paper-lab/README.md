# Paper Lab

A study app for getting into AI research. It's one HTML file (`index.html`) and runs as a Claude artifact, so the same link works on desktop and in the Claude mobile app.

- **Path**: a map of 21 landmark papers (backprop → Constitutional AI), showing which paper builds on which, with progress per track.
- **Each paper** has an overview (summary, why it matters, an analogy, key ideas, glossary), links to the arXiv page, PDF and HTML, and a reading status and pin.
- **Simulate**: 7 interactive demos: optimiser race, neural-net trainer, self-attention heatmap, next-token sampling, word vectors, diffusion noise, compute-optimal scaling.
- **Code**: Python with numpy in the browser (Pyodide). Starter code for every paper; your edits are saved. `plot(...)` draws line charts.
- **Ask Claude**: tutor with one-tap prompts (analogy, explain simply, key equation, quiz, limitations, what next), paste a passage, save answers to notes.
- **Notes**: per-paper notes that autosave, plus a searchable view of all notes.
- **Related**: curated "builds on / led to" links, plus Claude web search for more, which you can pin into your library.

Storage: inside Claude the library syncs per user through the artifact database (`data/users/<id>/<paperId>`). Opened as a plain file, it falls back to `localStorage`.
