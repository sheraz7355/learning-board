# Learning Board

A drawing board for learning and explaining things. Draw roughly with the mouse; it tidies up for you.
- A wobbly circle becomes a perfect circle.
- A line between two shapes becomes an arrow that stays attached when you move them.
- Your handwriting becomes neat text.

Then make it move:
- dots flow along arrows;
- things appear one step at a time, with what to say at each step;
- answers hide under quiz cards until you click them.

Works on **Windows, Mac and Linux**, in Chrome, Edge, Firefox or Safari. Boards are saved on your own computer.

## Install (once)

You need **Node.js 20.19 or newer** ([nodejs.org](https://nodejs.org), the LTS version) and **git**.

```
git clone <this repository's address> learning-board
cd learning-board
npm install
npm start
```

`npm start` builds the app and opens it at **http://localhost:4747**. Keep that window open while you use it
(Ctrl+C stops it). Next time, just run `npm start` in that folder.

**Make it an app:** in Chrome or Edge, click the install icon at the right of the address bar (or menu →
"Install Learning Board"). It then opens in its own window from the Start menu, Dock or desktop. Run
`npm start` first.

## How to use it

| Do this | What happens |
|---|---|
| Pen (**P** or 7): draw a shape, then **pause a moment** before letting go | A ring buzzes, and on release the stroke snaps (with a little shake) into a perfect circle, ellipse, rectangle, square, triangle, diamond or straight line |
| **Double-click** a stroke | Perfects it afterwards |
| Draw a line **from one shape to another** (and hold) | They get an arrow that follows them when they move |
| Write with the pen, then **hold C** (about a second) | The word or line you just wrote (or the writing under the mouse) becomes neat, correctly spelled text in a handwriting font. Needs internet |
| Select handwriting → **Aa To text** (Alt+W) | The same for exactly what you selected; other readings are offered next to it |
| **/** or **＋ Blocks** | Type a structure and get a clean diagram: `array 3 1 4`, `list 1 2 3`, `tree 8 3 10 1 6` (binary search tree), `heap 9 7 8`, `stack 1 2 3`, `queue a b c`, `graph A-B B->C C-D:4`, `matrix 1 2; 3 4`, `grid 3x4`, `hash 7 apple pear` |
| Select boxes → **⊞ Tidy** (Alt+T) | Lines them up in rows and columns, evenly spaced and the same size; their arrows follow |
| **Alt+C** | Clean up: every rough shape on the board becomes perfect at once (small letters are left alone) |
| **Alt+H** | Highlighter: a wide see-through marker for marking a path; Alt+H again for the pen |
| Select handwriting → **Straighten** (Alt+L) | Keeps your handwriting, lines it up level and smooths it |
| Select an arrow → **Flow** (Alt+F) | A glowing dot travels along it, and on through arrows that continue one another. Pick a kind (**Dot**, **Stream**, **Comet**, **Ants**, **Wave**) and a colour |
| **🎨 Style** (top right) | Restyles the whole board: **Sketch** (hand-drawn, the lessons' look), **Chalkboard**, **Clean**, **Marker**, **Blueprint**, **Notebook** |
| Select things → **Next step** (Alt+N) | They appear one step later in Play |
| Select a box → **? Quiz** (Alt+Q) | In Play it hides under a card until clicked |
| **Steps** (top right) | Write what to say at each step; **+ Add a step** for a step that only says something |
| **▶ Play** (Alt+Enter) | Step by step: → or Space next, ← back, **S** spotlight (dims earlier steps), Esc to close |
| **K** | Laser pointer, for pointing while you explain |
| Ctrl/⌘ + Z | Undo. A perfected shape goes back to your original ink |
| Scroll, pinch, Ctrl/⌘ + scroll | Move around and zoom; Space + drag pans |

**Boards** (**Shift+Tab**, or **☰** at the top right) open as a file tree on the left, beside the board:
- **Folders:** make one with the folder button, then drag boards onto it, or use **⋯ → Move to…**. Folders can
  hold folders. Drag between rows to put things in your own order. Removing a folder keeps what was inside it.
- **Nothing jumps:** the list is never re-sorted by "last edited". Opening a board only highlights it, and the
  tree comes back where you left it. Its folder opens by itself if needed.
- **Tidy up:** boards named like lectures (`L4 · …`, `L13b · …`, `Lecture 7 …`) get a one-click offer to go into
  *Lecture 1, Lecture 2…* folders, part a before part b. Lessons that share a prefix (`OS · …`) go together too.
- **Find** (the box at the top): type `lecture 4` or `semaphore`; Enter opens the first match.
- **Keyboard:** ↑ ↓ move, → / ← open and close folders, Enter opens, F2 renames, Esc closes.
- **New board** goes in the folder you are in and asks for its name. **⋯** on a row: rename, move, download,
  delete. **⋯** at the top: download this board, **Open file** (`.excalidraw` or `.zip`), **Select several** (move
  them together, or download them as one `.zip` that keeps the folders).
- A lesson you opened is one row (the lesson), not a second copy among your boards.

**?** shows all of this, plus two switches:
- **Hold to perfect:** on by default.
- **Perfect every shape automatically:** off by default, so letters like O and l stay as you wrote them.

## Privacy

- **Boards** stay in your browser on your computer (IndexedDB). Nothing is uploaded.
- **Aa To text** sends only the pen strokes you selected to Google's handwriting service, which reads them. If
  you never press it, nothing leaves your computer.
- **The server** (`npm start`) listens on this computer only (127.0.0.1).

## Lessons

Lessons are explanation files (`lessons/*.json`) that open as boards with their steps already made.
Four come with it (open them from ☰ Boards → Lessons): *How a web page reaches you*, *What Learning Board is
made of*, *How Learning Board was built, step by step*, and *How a messy circle becomes perfect* (the shape
recognizer's algorithm: resampling, the recursive RDP corner search, fitting). The format, and how a new lesson
appears live, are in [docs/LESSONS.md](docs/LESSONS.md).

## Lesson boards from any AI (Gemini, ChatGPT, Claude…)

1. Once: **⇣ Import lesson → Copy AI rules**, and give that text to the AI (or attach
   [`LEARNING_BOARD_SKILL.md`](LEARNING_BOARD_SKILL.md) to a Gemini Gem / custom instructions).
2. Ask your question, then say **"format this for my learning board"**. It answers with one
   ` ```learning-board ` block.
3. Copy the whole answer and paste it on the board (⌘V / Ctrl+V), or **⇣ Import lesson**, or `/` → `import`.
   It is read on this computer: no AI is called while it draws.

You get a **lesson board**: a column of blocks, each one a visual picked from 100+ flavors (charts, systems
diagrams, mental models, and interactive blocks like flashcards, quizzes, what-if sliders and code
dissectors). Slightly broken JSON is repaired, a bad block shows as an error card while the rest still draw,
and the board checks that no two blocks in a row use the same kind of visual. On each block: **Data** (the
numbers as a table), **Swap visual** (another flavor for the same data), **Send to canvas** (adds it as an
image to the lesson's own drawing board, to draw on). **Visuals** shows every flavor with an example.

`npm run skill` rebuilds `LEARNING_BOARD_SKILL.md` from the registry (a test fails if it is out of date).
The engine is in `src/engine/`: `ingest.ts` (extract → repair → validate → lint), `shapes.ts` (the data
shapes), `flavors/` (the registry), `prims/` (the renderers), `view/` (the lesson view, import, gallery).

## For developers

| Command | What it does |
|---|---|
| `npm start` | Build, then serve on http://localhost:4747 (`WB_PORT` to change; `NO_OPEN=1` to not open a browser) |
| `npm run dev` | Live-reloading development server on http://localhost:5173 (run `npm run serve` too, for lessons) |
| `npm test` | Shape-recognition tests, including the accuracy check (at least 95% of 200 wobbly drawings of each shape) |
| `npm run typecheck` | TypeScript check |

The board is [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT), which draws on the graphics card.
What this project adds:
- `src/ink/`: shape recognition (`recognize.ts`, geometry only, under a millisecond a stroke) and handwriting
  (`handwriting.ts`).
- `src/board/`: the gestures (`useSmartInk.ts`), what they do to the board (`inkActions.ts`), saving
  (`storage.ts`) and lessons (`lessons.ts`).
- `src/learn/`: flowing dots, pulses, ticks and crosses (`FlowLayer.tsx`), Play (`Player.tsx`), and step data
  (`steps.ts`).
- `server.mjs`: the local server, plain Node with no packages.
- `player/`: the original lesson player.
