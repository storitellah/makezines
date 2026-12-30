# Architecture

Everything is in `index.html`: styles, markup and one script. No framework, no build step.

## Project

A zine is one JSON object, `state`. It holds the format, settings, theme, pages and a table of photo details with small thumbnails. Pages hold elements of three types: `image`, `text` and `shape`. All positions are in inches. They become pixels only when drawn, so the screen, PDF and paper agree.

## Storage

| Where | What |
|---|---|
| IndexedDB `makezines-library` | Every zine, with its name, size, date and cover picture |
| IndexedDB `zineit-assets` | Original photos and screen-size previews. Zines share them |
| IndexedDB `makezines-fonts` | Font files people add |
| localStorage `zineit_autosave` | A second copy of the zine on screen |

The `zineit` names are kept so that work from earlier versions opens. Photos no zine uses are removed after an hour. Two windows tell each other about changes over a `BroadcastChannel`.

A `.makezines` file is the project JSON plus its photos. Older `.bak` and `.zineit` files have the same structure.

## Fonts

About 70 families load with the page (`FONTS`). `GF_CATALOGUE` holds the names, kinds and weights of the rest of Google Fonts. `wantFont` adds a stylesheet for a family the first time something draws with it, and `ensureFonts` waits for it before an export. The font list fetches only the letters of each name, under a `pv ` family name, so previews never mix with the real font. Fonts people add go through `registerFont` and are packed into `.bak` files under `fonts`.

## Designs

Covers, page designs and back covers are recipes: functions that take a theme and return parts, with boxes as fractions of the page. `materializeAll` turns a recipe into elements for any format and shrinks text until it fits. A theme is a set of fonts, colours and preferred designs. A whole zine is a theme, a format and an ordered list of designs with starting words.

When a new design is applied, photos move across in reading order and words by role (title, caption, quote). Prompts that were never written over are dropped.

## Export

`renderPageCanvas` draws a page from the original photos at the chosen resolution. PDFs, images, the simulator and the flipbook file all use it. `pdfParts` writes the PDF, including trim and bleed boxes. Photo looks are colour matrices, applied as an SVG filter on screen and per pixel in exports.

## Flip and Print

`go('make'|'flip'|'print')` switches rooms and sets the address. `createFlipbook` is the page-turning engine. It uses nothing outside itself, because exported flipbook files contain a copy of it.

Everything printed is a list of sides from `sheetLayout`, `bookletLayouts` or `pageLayouts`. `placeOn` sets a side on the paper. `buildPress` draws the sides as HTML for the print window, so type stays sharp, and `renderSideCanvas` draws the same sides for the preview, PDF and sharing. `btPrint` sends pages to pocket printers.

## Tests

`tests/run-tests.js` runs the real page in jsdom through `window.__zineit`. jsdom has no canvas and no printer, so check exports in a browser too.
