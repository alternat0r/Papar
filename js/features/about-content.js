// [title, HTML, screenshot name]
export const SECTIONS = [
  ['Welcome', `<p><strong>Papar</strong> (Malay for “display”) is a presentation maker that runs entirely in your browser, in the spirit of Microsoft PowerPoint. There is no account and no upload: your files are read and written on your own device.</p>`, 'home'],
  ['Getting started', `<ul>
<li><strong>New presentation</strong> starts an A4 landscape deck with a title slide.</li>
<li><strong>Open .pptx</strong> opens an existing PowerPoint file. It opens with exactly the slides it contains; no empty slide is added.</li>
<li><strong>Drag and drop</strong> one or more .pptx files anywhere on the window to open them.</li>
<li>Files larger than <strong>50 MB</strong> show a warning first, so you can cancel.</li></ul>`, 'editor'],
  ['Recent documents', `<p>The home page keeps your <strong>20 most recent</strong> presentations, saved automatically in this browser as you work. Select one to continue, or ✕ to remove it. Clearing your browser data removes them too, so save important work as .pptx.</p>`, 'recent'],
  ['Slides and thumbnails', `<p>The left pane shows <em>every</em> slide and scrolls for long decks. Select a thumbnail to edit that slide. Drag thumbnails to reorder them, or use <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>. Hover a thumbnail to duplicate or delete it. Add slides with <strong>New slide</strong>, or pick a layout under Home.</p>
<p>The slide is zoomed to fit your screen width. Use − and + to zoom, and <strong>Fit width</strong> to return.</p>`, 'thumbnails'],
  ['Multiple documents', `<p>Each presentation opens in its own tab with its own undo history. Select a tab to switch, ✕ (or middle-click, or <kbd>Alt</kbd>+<kbd>W</kbd>) to close it. <kbd>Alt</kbd>+<kbd>PageUp</kbd>/<kbd>PageDown</kbd> moves between tabs. A gold dot marks changes not yet saved to a .pptx file.</p>`, 'tabs'],
  ['Text', `<p>Select a box, then click again (or double-click) to type. <kbd>Esc</kbd> finishes. With text selected, the Home tab changes font, size, bold, italic, underline, strikethrough, colour, highlight, alignment, bullets, numbering and indent. With the box selected but not being typed in, the same buttons apply to the whole box.</p>`, 'text'],
  ['Shapes and design', `<p>Insert rectangles, ovals, arrows, stars, callouts, lines and more. Change fill and outline under Home. The <strong>Design</strong> tab has themes, slide background, slide size (A4 by default, also 16:9 and 4:3) and layouts. Drag to move, use the round handles to resize, and the gold handle to rotate. Hold <kbd>Alt</kbd> to drag without snapping.</p>`, 'design'],
  ['Tables', `<p>Insert → Table asks for rows, columns and one of several <strong>preset styles</strong>. While a table is selected, the <strong>Table</strong> tab changes the style, toggles the header row and banded rows, and adds or removes rows and columns. <kbd>Tab</kbd> moves to the next cell.</p>`, 'tables'],
  ['Pictures and cropping', `<p>Insert → Picture, drop a picture on the window, or paste one. Select it and choose <strong>Picture → Crop</strong> (or double-click). Drag the frame or its handles, or pick 1:1, 4:3 or 16:9. Cropping keeps the original, so you can crop again or reset it.</p>`, 'crop'],
  ['Presenting', `<p>Press <strong>Present</strong> or <kbd>F5</kbd> (<kbd>Shift</kbd>+<kbd>F5</kbd> from the current slide). Move with arrows, space, click or swipe. <kbd>N</kbd> shows your speaker notes, <kbd>B</kbd> blanks the screen, <kbd>Esc</kbd> ends. Each slide can have a Fade, Push, Wipe or Cover transition. Type notes in the box under the slide.</p>`, 'show'],
  ['Versions', `<p>View → <strong>Save version</strong> keeps a named snapshot. Papar also takes one when you open a file, each time you save, and every few minutes while you edit. <strong>Version history</strong> restores any of the last 30; your current state is saved as a version first. Versions live in this browser.</p>`, 'versions'],
  ['Saving and exporting', `<p><strong>Save</strong> (<kbd>Ctrl</kbd>+<kbd>S</kbd>) downloads a .pptx that opens in PowerPoint. Under View you can export a <strong>PDF</strong> (choose “Save as PDF” in the print dialog) or <strong>PNG</strong> pictures.</p>`, null],
  ['Dark mode, install and share', `<p><strong>Dark</strong> switches the interface between light and dark; slides keep their own colours. <strong>Install</strong> adds Papar to your device so it opens like an app and works offline. <strong>Like it? Share it.</strong> shares a link to Papar, never your documents.</p>`, 'dark'],
  ['Keyboard shortcuts', `<ul>
<li><kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Y</kbd> undo, redo</li>
<li><kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>X</kbd> / <kbd>V</kbd> / <kbd>D</kbd> copy, cut, paste, duplicate objects</li>
<li><kbd>Ctrl</kbd>+<kbd>O</kbd> / <kbd>S</kbd> / <kbd>F</kbd> / <kbd>P</kbd> open, save, find, PDF</li>
<li>Arrows nudge the selection (<kbd>Shift</kbd> for bigger steps); <kbd>Delete</kbd> removes it</li>
<li><kbd>PageUp</kbd> / <kbd>PageDown</kbd> previous, next slide</li></ul>`, null],
  ['Limits and privacy', `<p>Papar covers everyday slides, not all of PowerPoint. When opening a file, <strong>charts, SmartArt, video, audio, animations and EMF/WMF pictures are not kept</strong>; grouped objects are ungrouped, and some theme effects and fonts may look different. Keep your original file. Old .ppt files are not supported.</p>
<p>Nothing you make is sent to a server. Recent documents and versions are stored in this browser only.</p>`, null],
  ['Licence', `<p>Papar is open source under the Apache License 2.0. Source code: <a href="https://github.com/alternat0r/Papar" target="_blank" rel="noopener">github.com/alternat0r/Papar</a>. It uses <a href="https://stuk.github.io/jszip/" target="_blank" rel="noopener">JSZip</a> (MIT).</p>`, null],
];
