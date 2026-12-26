# Paper Lab

A study app for getting into AI research. It's one HTML file (`index.html`) and runs as a Claude artifact, so the same link works on desktop and in the Claude mobile app.

- **Path**: a timeline of 184 papers from backprop (1986) to late 2026 across eleven tracks (Foundations, Language models, Scaling & alignment, Vision & generative, Reasoning & agents, AI safety, Agents, apps & interfaces, Evaluation & product, Integrity & trust, Research craft, Recommender systems), showing which paper builds on which, with reading suggestions, **reading lists for your next role** (Gemini on Devices prep, AI research PM, AI integrity / trust & safety, AI safety research, choosing what to research, recommender systems, LLMs on small devices), a **Suggestions from friends** list, progress, pinned papers and a **Latest advances** feed (Claude web search).
- **Cases**: research told as a mystery. Seven case files (recommender systems, agents in the wild, how apps are changing, AI safety, evaluation, integrity, choosing what to research) each open with a problem, follow clues through 5 or 6 papers with a mission per paper and a reveal, and end at the open questions, where Claude can pitch you a first project. Describe your own problem and Claude builds a case from your library.
- **Read**: 167 of the arXiv papers come bundled with the app as private PDFs, so they open straight away. **Text** view pulls the exact text out of the PDF into clean, reflowed paragraphs with a table of contents and page markers; **Pages** view shows the original pages. Text view splits the paper into numbered parts you can fold, with a rail along the right edge to tap or drag to any part, a check on each part you've finished, and a recap at the end of each part (from Claude). Select text to get a simple explanation (Claude can search the web, and lists its sources), look it up, get an analogy, highlight it or quote it in your notes. For the papers that aren't bundled (Backprop, AlexNet, Scaling Monosemanticity, and SD3, OSWorld and UI-TARS, which are over the 32 MB limit, plus anything you add), choose the PDF once and it's saved for every device.
- **Each paper** has a cover, an overview with the authors' exact abstract, the key equation (KaTeX), an analogy, key ideas and a glossary, plus a **paper map**: Claude reads the full text and lays out problem → key idea → method → results → limits, each backed by a quote that is checked word for word against the PDF and links to that spot in the text.
- **Simulate**: 7 interactive demos: optimiser race, neural-net trainer, self-attention heatmap, next-token sampling, word vectors, diffusion noise, compute-optimal scaling.
- **Code**: Python with numpy in the browser (Pyodide). Starter code for every paper; your edits are saved. `plot(...)` draws line charts.
- **Ask Claude**: tutor with one-tap prompts (analogy, explain simply, key equation, quiz, limitations, what next), paste a passage, save answers to notes.
- **Notes**: per-paper notes that autosave, highlights, plus a searchable view of all notes.
- **Later work**: for every paper, a curated list (147 entries) of papers that improved on it, challenged or refuted it, explained it or replaced it, plus "Find newer work" (Claude web search). Pin any of them into your library.

Storage: inside Claude the library syncs per user through the artifact database (`data/users/<id>/<paperId>`). Opened as a plain file, it falls back to `localStorage`.

## Files

`index.html` loads `styles.css` and the scripts in `js/`: `data.js` (papers, later work, equations, bundled PDF ids, abstracts), `starter-code.js`, `core.js` (storage and routing), `covers.js` (generated SVG covers), `views.js`, `claude.js` (tutor, later work, latest feed), `reader.js` (pdf.js reader, text extraction, highlights, parts and recaps, paper map), `python.js`, `sims.js`, `boot.js`.
## Figures in the text
Figures and tables are found by their captions, cut from the PDF page and shown inline in the Text view. Tap one to enlarge it, or use "Explain this figure" to send the image to Claude.

## Selecting and highlighting
Long-press and drag to select, as usual. **Tap to select** in the reader toolbar is optional: tap a sentence to select it, tap another to stretch the selection, tap inside it to clear. Selections snap to whole words. Highlights are saved by their exact position in the paragraph, and tapping a highlighted sentence offers **Unhighlight**.
