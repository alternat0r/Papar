# Papar

Make and present slides in your browser. Papar (Malay for "display") is a PowerPoint-style
presentation maker with no server and no account: your files stay on your device.

**Open it: https://alternat0r.github.io/Papar/**

![Papar editor](docs/screenshots/editor.png)

## Features

- A4 slides by default (16:9 and 4:3 too), fitted to your screen width
- Opens and saves PowerPoint `.pptx`; drag and drop to open
- Thumbnail pane for every slide, with reorder, duplicate and delete
- Several presentations open at once, in tabs
- Rich text, shapes, themes, backgrounds and layouts
- Tables with preset styles, pictures with non-destructive cropping
- Slide show with transitions and speaker notes
- 20 most recent documents, with version history
- Find and replace; export to PNG
- Save as PDF, with an optional password (AES-256) and watermark
- Light and dark mode, installable and usable offline

The full user guide, with screenshots, is under **About** in the app.

## Limits

Charts, SmartArt, video, audio, animations and EMF/WMF pictures in an opened file are not kept,
and grouped objects are ungrouped. Keep your original file. Old `.ppt` files are not supported.

## Run it locally

There is no build step. Serve the folder with any static web server, for example:

```sh
python -m http.server 8000
```

Then visit http://localhost:8000. (Opening `index.html` straight from disk will not work.)

## Layout

| Path | Contents |
| --- | --- |
| `js/core/` | Document model, rendering, editing canvas, interface pieces |
| `js/features/` | One module per feature |
| `css/`, `assets/` | Styles, icons and the batik artwork |
| `vendor/` | [JSZip](https://stuk.github.io/jszip/) (MIT) |

The version number lives in `js/version.js`; see [CHANGELOG.md](CHANGELOG.md).

## Licence

[Apache License 2.0](LICENSE)
