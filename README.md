# Rezka Redesign

A browser extension that gives HDrezka a new look: a full-width layout, big poster-style type, 12 colour themes with a light and dark mode, and a new video player with a Netflix-style next-episode flow.

It only restyles the site in your own browser. It does not host, download or unlock any content, and it is not affiliated with HDrezka.

![Title page](docs/title.jpg)

## What it does

**Look and layout**
- Full-width pages instead of the narrow centred column, with large headings and clean cards.
- 12 colour themes (one-colour, two-colour and multi-colour gradients) with frosted "liquid glass" panels, in dark, light or system mode.
- New header with genre menus and search (press `/` anywhere).
- Card preview on hover (can be turned off).

**Title pages**
- Big IMDb, Kinopoisk and Rezka ratings, a "Continue" button that remembers your episode.
- Seasons and episodes as one clear list, with the IMDb rating of every episode (needs a free OMDb key, see below).
- Theater mode (`T`): the player fills the whole tab. When you scroll back near it, it snaps into place.

**Player**
- New controls, timeline thumbnails, quality and speed menus, subtitle size, colour and position.
- Hotkeys: `Space` pause (hold it for 2× speed), `←` `→` ±10 seconds, `↑` `↓` volume, `S` skip intro or recap, `N` next episode, `M` mute, `F` fullscreen, `?` list of all hotkeys. A small plate shows what changed instead of the whole control bar.
- The playback speed you pick is remembered for the next episodes.
- "Skip recap" and "Skip intro" buttons, using community data from [TheIntroDB](https://theintrodb.org).
- When the end credits start, a 5-second countdown to the next episode (also across seasons). An autoplay switch in the control bar turns this off.
- Picture-in-picture with subtitles. In Chromium-based browsers it can open by itself when you switch tabs.

| Player | Episodes with IMDb ratings |
|---|---|
| ![Player](docs/player.jpg) | ![Episodes](docs/episodes.jpg) |

![Themes](docs/themes.jpg)

## Install

The extension is not in the Chrome Web Store, so it is installed by hand. It works in Chromium-based browsers: Chrome, Edge, Brave, Opera, Vivaldi, Arc, Helium.

1. Download `rezka-redesign-<version>.zip` from the [latest release](https://github.com/S0ya13/rezka-redesign/releases/latest) and unzip it.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped `rezka-redesign` folder (the one with `manifest.json` inside).
5. Open or reload HDrezka.

Keep the folder where it is: the browser loads the extension from it. To update, replace the folder with a newer release and press the reload icon on the extension's card in `chrome://extensions`.

Supported domains: `hdrezka.me`, `rezka.ag`, `rezka-ag.net` and the usual `hdrezka.*` mirrors listed in [`manifest.json`](extension/manifest.json).

### IMDb ratings per episode (optional)

Episode ratings come from [OMDb](https://www.omdbapi.com/apikey.aspx). Get a free key there (1,000 requests a day), then open the profile menu on the site, choose **Настройки расширения** (extension settings) and paste it in. The same field is in the extension's Options page. Ratings are cached for a week. The key stays in your browser's extension storage.

## Notes

- The interface text is in Russian, like the site itself.
- No analytics or tracking. Besides HDrezka itself, the extension only talks to OMDb (if you add a key), TheIntroDB (for skip buttons) and Google Fonts (for the typeface).
- If the site changes its markup, some parts may break until the extension is updated.

## License

[MIT](LICENSE)
