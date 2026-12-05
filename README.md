[![GitHub Repo stars](https://img.shields.io/github/stars/DuckTapeKiller/etymology-multilingual?style=flat&logo=obsidian&color=%2316a085)](https://github.com/DuckTapeKiller/etymology-multilingual/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/DuckTapeKiller/etymology-multilingual?logo=obsidian&color=%2316a085)](https://github.com/DuckTapeKiller/etymology-multilingual/issues)
[![GitHub closed issues](https://img.shields.io/github/issues-closed/DuckTapeKiller/etymology-multilingual?logo=obsidian&color=%2316a085)](https://github.com/DuckTapeKiller/etymology-multilingual/issues?q=is%3Aissue+is%3Aclosed)
[![GitHub manifest version](https://img.shields.io/github/manifest-json/v/DuckTapeKiller/etymology-multilingual?logo=obsidian&color=%2316a085)](https://github.com/DuckTapeKiller/etymology-multilingual/blob/main/manifest.json)
[![Downloads](https://img.shields.io/github/downloads/DuckTapeKiller/etymology-multilingual/total?logo=obsidian&color=%2316a085)](https://github.com/DuckTapeKiller/etymology-multilingual/releases)

![Etymology Multilingual Art](https://github.com/user-attachments/assets/008aaa68-7574-475d-bf45-67277a94d044)

<a href="https://community.obsidian.md/plugins/etymology-multilingual"><img alt="Get it on Obsidian" src="assets/get-it-on-obsidian.svg"></a>

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/ducktapekiller)

This plugin allows you to look up the etymology of words in English, Spanish, and French directly within your Obsidian notes. For Spanish it also has [Consulta](#consulta), a side panel for the dictionaries and corpora of the RAE and the ASALE, from which you can quote and cite straight into your note.

It is a fork and extension of the [Etymology Lookup](https://github.com/clairefro/obsidian-plugin-etymology-lookup) plugin by **clairefro**, which originally supported only English. This version introduces multilingual support, dictionary integration, caching, and more.

## Features

- **Multilingual Support** — Look up word origins in English, Spanish, and French.
- **Contextual Search** — Highlight a word, right-click, or use the command palette to fetch its etymology.
- **Default Language** — Set a preferred language in settings to skip the language prompt entirely.
- **Dictionary Integration** — Save an etymology directly into a matching note's frontmatter property (e.g. `Etimología`) inside a configured folder.
- **Paste at Cursor** — Insert an etymology into your active note at the cursor position.
- **Copy to Clipboard** — Copy any etymology result with one click.
- **In-Memory Caching** — Repeated lookups for the same word are instant. Configurable TTL (default: 30 minutes).
- **Keyboard Shortcuts** — Press `1`, `2`, or `3` in the language prompt to select a language instantly.
- **Loading Indicator** — Animated spinner while results are being fetched.
- **Consulta panel** — Look words up in the DLE, DPD, DAMER, TDHLE, CORDE and CREA in a side panel beside your note, and insert a selected passage as a quote with its citation, or the citation alone. See [Consulta](#consulta) below.

## Data Sources

This plugin fetches data from the following online dictionaries (internet connection required):

### English

- [Online Etymology Dictionary](https://www.etymonline.com) (Douglas Harper).

### Spanish

- **Diccionario Etimológico de Chile**.
- **DPD** and **DLE** (RAE) — the RAE's sites refuse requests that do not come from a browser, so the results offer to open the word in the [Consulta](#consulta) panel (the DLE gives the etymology on the first line of the entry).

### French

- [Wiktionnaire](https://fr.wiktionary.org) (French Wiktionary).
- [CNRTL](https://www.cnrtl.fr) — Centre National de Ressources Textuelles et Lexicales.

## How to Use

1. **Highlight** a word in your active note.
2. Do one of the following:
   - Open the Command Palette (`Ctrl/Cmd + P`) and run **"Etymology Multilingual: Search etymology"**.
   - Right-click the selection and choose **"Get etymology of …"**.
   - Click the bird icon in the ribbon (left sidebar).
3. Select a language (or skip this step if you've set a default in settings).
4. Browse the results in the modal. Each result has three actions:
   - **Copy** — copies the etymology text to your clipboard.
   - **Paste at cursor** — inserts the text into your active note at the cursor.
   - **Save to dictionary** — writes the etymology into a matching note's frontmatter (requires configuration, see below).

## Settings

Open **Settings → Etymology Multilingual** to configure:

| Setting | Description |
|---------|-------------|
| **Default language** | Skip the language prompt and always search in this language. Set to "Always ask" to be prompted each time. |
| **Cache duration** | How long (in minutes) to keep results in memory. Set to `0` to disable caching. |
| **Clear cache** | Manually clear all cached results. |
| **Dictionary folder** | Path to the folder containing your dictionary notes (e.g. `Diccionario`). Leave empty to disable dictionary integration. |
| **Dictionary property** | The frontmatter property where etymology will be saved (e.g. `Etimología`). |
| **Default source** | The dictionary or corpus the Consulta panel opens on, and the one the editor menu looks words up in. |

### Dictionary Integration

If you maintain a personal dictionary in Obsidian where each word is a separate note (e.g. `abarloar.md`, `abalorio.md`), you can save etymologies directly into those notes' frontmatter:

1. Set the **Dictionary folder** to the folder containing your word notes.
2. Set the **Dictionary property** to the frontmatter field name (e.g. `Etimología`).
3. When viewing etymology results, click **"Save to dictionary"** on the result you want to keep.
4. The plugin finds the note whose filename matches the searched word and updates the specified property.

## Consulta

![The Consulta panel beside a note: a definition selected in the DLE and the same passage inserted into the note as a quote with its citation](assets/consulta-quote.png)

Consulta is a panel in the right sidebar for the Spanish dictionaries and corpora of the Real Academia Española (RAE) and the Asociación de Academias de la Lengua Española (ASALE). You read the entry beside your note, and one click puts a quote or a citation into the note.

| Tab | Source | What it is for |
|-----|--------|----------------|
| **DLE** | [Diccionario de la lengua española](https://dle.rae.es) | Meaning, spelling, conjugation and etymology, with synonyms. |
| **DPD** | [Diccionario panhispánico de dudas](https://www.rae.es/dpd/) | Doubts of usage and norm. |
| **DAMER** | [Diccionario de americanismos](https://www.asale.org/damer/) | Words and senses used in the Americas, marked by country. |
| **TDHLE** | [Tesoro de los diccionarios históricos](https://www.rae.es/tdhle/) | The RAE's historical dictionaries, with the scanned pages. |
| **CORDE** | [Corpus diacrónico del español](https://corpus.rae.es/cordenet.html) | Examples of use in texts up to 1974. |
| **CREA** | [Corpus de referencia del español actual](https://apps2.rae.es/CREA/view/inicioExterno.view) (annotated version) | Examples of use in texts from 1975 to 2000, searched by lemma or by form. |

### Look a word up

1. Select a word in your note, right-click it and choose **Look up "…" in DLE**. The panel opens in the right sidebar with the entry.
2. To look up another word, type it in the panel's search box and press Enter.
3. To see the same word in another source, click its tab. A word you have typed but not looked up yet is looked up in the tab you click.

The right-click menu uses the **Default source** in the settings, which is the DLE unless you change it. You can also open the panel with the library icon in the ribbon (**Open Consulta**), or select a word and run **Look up selection in DLE** (or in DPD, DAMER, TDHLE, CORDE or CREA) from the Command Palette.

### Quote and cite

1. Put the cursor in your note where the quote should go.
2. Select a passage in the panel with the mouse. On the TDHLE's scanned pages you can select the text too.
3. Click **Insert the selected passage as a quote**, the quotation-marks icon at the right of the toolbar. The passage goes into the note as a quote, with its citation inside the quote.

**Insert citation in the note**, the bookmark icon next to it, inserts only the citation of the page on screen. The screenshot at the top shows both: a quote from the DLE, then the citation of a DAMER entry.

The citations follow each site's own "Cómo citar" or "Modo de cita" where it gives one, with the date of your lookup. The quote in the screenshot reads:

> Persona que concierta, encubre o facilita una relación amorosa, generalmente ilícita.
>
> REAL ACADEMIA ESPAÑOLA: *Diccionario de la lengua española*, 24.ª ed., \[versión 24 en línea\]. <https://dle.rae.es/alcahuete> \[5 de diciembre de 2026\].

### How each source is shown

**DLE, DPD, TDHLE, CORDE and CREA** appear as the sites themselves, in a browser view inside the panel, with back, forward and reload buttons and a button that opens the page in your browser.

**DAMER** is drawn by the plugin in Obsidian's own style. It suggests words as you type, and the links between entries work.

<img src="assets/consulta-damer.png" alt="The DAMER entry for chévere drawn in Obsidian's style, with the countries for each sense" width="783">

**CORDE** has two year boxes next to the search box. For a frequent word CORDE finds too many documents to show examples, and the panel says so; a span of years narrows the search. Here *corazón* between 1400 and 1450 gives 161 cases in 26 documents:

<img src="assets/consulta-corde.png" alt="CORDE concordances for corazón between 1400 and 1450 in the panel" width="783">

**CREA** searches by **Lemma** (every form of the word) or by **Form**, chosen next to the search box. The panel fills in CREA's search form and presses its Concordance button for you.

### The RAE's browser check

The RAE protects its sites with Cloudflare's browser check. The first time you open one of them, the panel says the site is checking the browser. The check usually passes by itself, sometimes only after half a minute; if it shows a checkbox, tick it. Obsidian then remembers the check for all the RAE's sites, also after a restart.

### From the etymology window

The RAE's sites no longer answer the plugin's background requests, so for a Spanish word the etymology window lists the DPD and the DLE with a button that opens the word in the panel. The Diccionario Etimológico de Chile still shows its etymology in the window.

<img src="assets/etymology-window.png" alt="The etymology window for corazón with the Open in DPD and Open in DLE buttons" width="560">

### On mobile

DAMER works fully. The RAE's sites can only be shown inside Obsidian on desktop, so on a phone or tablet their tabs open the page in your browser.

### Fair use

The panel is a browser for your own lookups: one page for each word you look up, nothing fetched in the background and nothing stored. Only the passages you select go into your notes, with their source. The content belongs to the RAE and the ASALE; see their legal notices ([RAE](https://www.rae.es/aviso-legal), [ASALE](https://www.asale.org/info/asale/aviso-legal)).

## Installation

### Manual Installation

1. Download the latest release from the [GitHub Releases](https://github.com/DuckTapeKiller/etymology-multilingual/releases) page.
2. Extract `main.js`, `manifest.json`, and `styles.css`.
3. Place them in `.obsidian/plugins/etymology-multilingual/`.
4. Reload Obsidian and enable the plugin.

## Credits

- Original code and concept by [clairefro](https://github.com/clairefro).
- English data courtesy of [Etymonline](https://www.etymonline.com).
- Spanish data courtesy of [RAE](https://www.rae.es), [ASALE](https://www.asale.org) and [Etimologías de Chile](https://etimologias.dechile.net).
- French data courtesy of [Wiktionnaire](https://fr.wiktionary.org) and [CNRTL](https://www.cnrtl.fr).
