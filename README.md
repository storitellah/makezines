<p align="center">
  <a href="https://makezines.com/"><img src="docs/assets/hero-flip.webp" alt="MakeZines. Lay it out, flip through it, print it and fold it. A zine turns its pages on a green cutting mat." width="100%"></a>
</p>

<h3 align="center"><a href="https://makezines.com/">https://makezines.com/</a></h3>
<p align="center">Free, with no account. Your photos stay on your device.</p>

<br>

## Pick one and make it yours

Click a zine to open it in the app.

<table>
<tr><td align="center" width="25%"><a href="https://makezines.com/#start=where-from"><img src="docs/assets/zine-where-from.webp" alt="Where I’m from, a zine turning its pages" width="100%"><br>Where I’m from</a></td><td align="center" width="25%"><a href="https://makezines.com/#start=mixtape"><img src="docs/assets/zine-mixtape.webp" alt="Mixtape, a zine turning its pages" width="100%"><br>Mixtape</a></td><td align="center" width="25%"><a href="https://makezines.com/#start=recipes"><img src="docs/assets/zine-recipes.webp" alt="Recipes, a zine turning its pages" width="100%"><br>Recipes</a></td><td align="center" width="25%"><a href="https://makezines.com/#start=photo-essay"><img src="docs/assets/zine-photo-essay.webp" alt="Photo essay, a zine turning its pages" width="100%"><br>Photo essay</a></td></tr>
<tr><td align="center" width="25%"><a href="https://makezines.com/#start=event"><img src="docs/assets/zine-event.webp" alt="Event, a zine turning its pages" width="100%"><br>Event</a></td><td align="center" width="25%"><a href="https://makezines.com/#start=travel-diary"><img src="docs/assets/zine-travel-diary.webp" alt="Travel diary, a zine turning its pages" width="100%"><br>Travel diary</a></td><td align="center" width="25%"><a href="https://makezines.com/#start=how-to"><img src="docs/assets/zine-how-to.webp" alt="How to, a zine turning its pages" width="100%"><br>How to</a></td><td align="center" width="25%"><a href="https://makezines.com/#start=newborn"><img src="docs/assets/zine-newborn.webp" alt="First year, a zine turning its pages" width="100%"><br>First year</a></td></tr>
</table>

<br>

## Lay it out

<a href="https://makezines.com/"><img src="docs/assets/editor.jpg" alt="The Make page: photos on the left, a double page on the cutting mat, layouts on the right, every page along the bottom" width="100%"></a>

<br>

## Change the whole look in a click

<a href="https://makezines.com/"><img src="docs/assets/style.webp" alt="The same recipe zine changing fonts and colours as different sets are picked" width="100%"></a>

<br>

## 1,888 fonts, or your own

<a href="docs/FONTS.md"><img src="docs/assets/fonts.webp" alt="Font names as paper labels on the cutting mat, each in its own typeface" width="100%"></a>

<br>

## Print it at home

<a href="docs/PRINTING.md"><img src="docs/assets/print.jpg" alt="Eight pages laid out on one sheet of A4, ready to print over Wi-Fi, Bluetooth or USB" width="100%"></a>

<br>

## One sheet, one cut

<p align="center"><a href="docs/PRINTING.md"><img src="docs/assets/one-sheet.webp" alt="Eight pages on one side of A4 with fold lines, and scissors cutting along the middle" width="72%"></a></p>

<br>

## On your phone too

<a href="https://makezines.com/"><img src="docs/assets/phone.jpg" alt="Four phones: a page being edited, the fonts and colours sheet, the flipbook and the print page" width="100%"></a>

<br>

<p align="center">
  <a href="docs/GUIDE.md">Guide</a> &nbsp;·&nbsp;
  <a href="https://makezines.com/faq">FAQ</a> &nbsp;·&nbsp;
  <a href="docs/PRINTING.md">Printing</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changes</a> &nbsp;·&nbsp;
  <a href="https://makezines.com/privacy">Privacy</a> &nbsp;·&nbsp;
  <a href="https://makezines.com/terms">Terms</a>
</p>

<details>
<summary><b>Keyboard shortcuts</b></summary>

<br>

On a Mac, use Cmd in place of Ctrl.

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd> <kbd>S</kbd> | Save |
| <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>S</kbd> | Back up this zine |
| <kbd>Ctrl</kbd> <kbd>Z</kbd> | Undo. Add <kbd>Shift</kbd> to redo |
| <kbd>Ctrl</kbd> <kbd>C</kbd> / <kbd>X</kbd> / <kbd>V</kbd> | Copy, cut and paste, also between zines |
| <kbd>Ctrl</kbd> <kbd>D</kbd> | Duplicate |
| Arrow keys | Move what is selected by one pixel, or turn the page |
| <kbd>Shift</kbd> and arrow keys | Move it by ten pixels |
| <kbd>Alt</kbd> and arrow keys | Move a photo inside its frame |
| <kbd>Esc</kbd> | Leave a text box or a setting, so the arrow keys move the item again |
| <kbd>Shift</kbd> and drag | Move a photo inside its frame |
| <kbd>F</kbd> / <kbd>Shift</kbd> <kbd>F</kbd> | Fit or fill the frame |
| <kbd>P</kbd> | Preview |
| <kbd>\</kbd> | Hide or show the side panels |
| <kbd>?</kbd> | All shortcuts |

</details>

<details>
<summary><b>Run it yourself</b></summary>

<br>

There is no build step. Clone the repo and serve the folder.

```bash
git clone https://github.com/storitellah/makezines.git
cd makezines
python3 -m http.server 8080      # http://localhost:8080
```

Run the tests with Node. They load the real `index.html` and drive it.

```bash
cd tests && npm install && node run-tests.js
```

| Path | Contents |
|---|---|
| `index.html` | The whole app |
| `demo/` | The pages of the zine on the home screen |
| `faq.html`, `privacy.html`, `terms.html`, `pages.css` | The pages beside the app |
| `sw.js`, `install.js`, `manifest.webmanifest` | Offline use and installing |
| `screens/` | Pictures shown by the browser's install window |
| `tests/` | Test suite |
| `lightroom/` | [Lightroom Classic plug-in](docs/LIGHTROOM.md): send a selection to MakeZines with captions |
| `android/` | [Android app](docs/ANDROID-BUILD.md) wrapper |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [deployment](docs/DEPLOY.md), [fonts](docs/FONTS.md) and [printing](docs/PRINTING.md) |

Pushing to `main` publishes the site. Changes are listed in the [changelog](CHANGELOG.md).

</details>

<br>

<p align="center">
  Made in Nairobi by <a href="https://storitellah.com">Storitellah</a> to support <a href="https://thisiswherewearefrom.com/">This is where we’re from</a>,<br>weekly photography workshops for young people in Kibera.
</p>
<p align="center">
  <a href="https://ko-fi.com/kiberastories">Ko-fi</a> &nbsp;·&nbsp;
  <a href="https://www.patreon.com/c/kiberastories">Patreon</a> &nbsp;·&nbsp;
  <a href="https://instagram.com/thisiswherewearefrom">Instagram</a> &nbsp;·&nbsp;
  hello@makezines.com
</p>
<p align="center"><sub>The pictures inside these zines are illustrations made for this page.</sub></p>
