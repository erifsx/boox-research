# PDFN 1

PDFN is Folio Ink’s experimental, open PDF extension. A `.pdfn` file is a PDF containing an ordinary page presentation and two required embedded files plus an optional native source. It is a project format, with no claim of registration or support from third-party readers. Some viewers require a copy renamed to `.pdf`. PDF optimizers and print-to-PDF can strip attachments.

## Desktop CLI

Use Node.js 22.7+ or 24. Extract the entire CLI zip, keeping the assets folder beside cli. No package installation, login or network access is required. These commands also work from the repository root.

```sh
node cli/pdfn.mjs import source.pdf book.pdfn
node cli/pdfn.mjs add book.pdfn typed.pdfn 1 0.42 side "Sam Lee" "Compare with Table 1."
node cli/pdfn.mjs notes typed.pdfn
# Replace NOTE_ID with the note's id from the preceding command.
node cli/pdfn.mjs edit typed.pdfn revised.pdfn NOTE_ID - < revision.txt
node cli/pdfn.mjs search book.pdfn "attention"
node cli/pdfn.mjs original book.pdfn untouched.pdf
node cli/pdfn.mjs render book.pdfn as-placed.pdf
node cli/pdfn.mjs render book.pdfn inline.pdf inline
node cli/pdfn.mjs render book.pdfn margin.pdf side
node cli/pdfn.mjs force book.pdfn visible.pdfn inline
```

For a book, Word file or web page, use the same commands with the appropriate input extension. The conversion extracts text locally. The original command recovers the native file.

```sh
node cli/pdfn.mjs import book.epub reading.pdfn
node cli/pdfn.mjs add reading.pdfn draft.pdfn 1 0.4 inline "Sam Lee" "Review claim"
node cli/pdfn.mjs ink draft.pdfn annotated.pdfn 1 0.4 side "Sam Lee" --draw
node cli/pdfn.mjs original annotated.pdfn recovered.epub
node cli/pdfn.mjs render annotated.pdfn annotated.pdf
```

Open the printed one-use loopback URL in a browser on the same computer. Draw with pen, touch or mouse and optionally enter searchable text. The [writing pad](docs/DesktopInk.png) receives no document content and closes its server after submission or 30 minutes. For automation, replace `--draw` with a JSON filename or `-` for standard input. Supply an array of strokes or an object such as `{"text":"Check","strokes":[[[20,22],[25,40],[60,15]]]}`. Coordinates use the 1,000-unit writing width described below.

To attach to an existing passage, run `notes` and copy a highlight ID. In either `add` or `ink`, replace the fraction with `@HIGHLIGHT_ID` and use the last page of that selection. For example, `node cli/pdfn.mjs add book.pdfn reply.pdfn 1 @HIGHLIGHT_ID side Sam "Check the baseline"`. The positional syntax below creates a short gold location highlight or reuses a highlight with the same split point.

For a keyboard-only workflow, use `add` with the input and output paths, page number starting at 1, vertical position from 0 (top) to 1 (bottom), placement (`inline` or `side`), author and text. Use `edit` with the paths, note ID and replacement text. Both commands accept `-` as the text argument to read UTF-8 standard input, including paragraphs. Edits retain attribution and placement. The CLI refuses to replace handwritten notes. Open the resulting file with **Library → Import file** and choose the same display name to continue editing. Each import creates a separate copy.

Text-only notes use `"kind":"text"`, a `text` string and an empty `strokes` array. Readers can display them without handwriting recognition. The optional kind field leaves PDFN 1 compatible with earlier readers. The CLI renders a visible preview and keeps the original PDF and editable data.

Use distinct destination paths. The CLI refuses to overwrite existing files. `render` produces a presentation PDF. `force` additionally retains the original and the editable payload in PDFN. `notes` writes the manifest as JSON. Search matches typed text, transcript or author, case-insensitively. Import initializes an unannotated document. The renderer and CLI share assets/pdfn.mjs with the Android reader.

## Reading metadata in 0.18

The optional fields below extend PDFN 1. Use version 0.18 or newer to edit these documents.

- `highlights` contains objects with a unique string `id`, `color` (Mint, Gold, Sky, Rose or Lilac) and nonempty `boxes`. Each box is `[page,left,top,right,bottom]` in normalized displayed page coordinates. A selection can span multiple lines or pages after reflow. Optional `quote` records the selected words. A location marker can have `location: true`.
- An optional note field `column` (for example `{"x":0.5,"right":false,"end":0.92}`) scopes inline insertion to one column. In normalized displayed page coordinates, `x` is a gutter position from 0.45 to 0.55, `right` selects the right lane when true, and `end` is the rejoin position after `at`, at most 1. Each lane grows independently until the rejoin, then the page continues below the taller lane. Margin rendering ignores this field for note width. Desktop replies to an existing highlight reuse its saved column. Without column information the CLI inserts full-width notes.
- New notes reference a highlight by `highlightId`. A note follows the last box. Multiple authors can share one highlight. Legacy unlinked notes are accepted on input. The app creates positional highlights for these on opening. Highlight color is included in the rendered presentation.
- `bookmarks` is an array of one-based page numbers in the editable file. `style` stores `face` (note, serif or mono), `pt`, `leading` and `margin` for reflowable sources. Page bookmarks and optional highlight ranges use `bookmarkOffsets` and `offsets` during repagination. These count UTF-16 units excluding whitespace at the first character of each anchored word.
- Typeface changes regenerate original.pdf from source.bin and move annotations before both IndexedDB records are committed together. The original native file is unchanged. Bookmark ribbons and controls are reader UI and are omitted from printed pages.

## Container

The PDF catalog's Names → EmbeddedFiles → Names array pairs filenames with file specifications. Each EF → F stream carries the corresponding bytes. PDFN 1 writers use a flat name tree with the following entries.

| File | Contents |
|---|---|
| original.pdf | Unchanged PDF input or stable reading PDF generated from a non-PDF source. |
| pdfn.json | UTF-8 JSON with format, version, bibliographic metadata and editable layers. |
| source.bin | Optional byte-for-byte native input for EPUB, MOBI, HTML, RTF, DOC and DOCX. |

For converted files the manifest includes a top-level field such as `"source":{"name":"book.epub","format":"epub"}`. Keep this field and source.bin together. Use Folio Ink 0.16 or later to preserve native attachments when editing. Treat embedded files as untrusted input.

The reading PDF defines pagination and anchors. The container’s visible pages are a generated presentation. Never re-render from those pages, which would duplicate the notes. A hidden preview still **contains** the notes. For a clean copy, explicitly export the original. Only share papers you have permission to redistribute.

```json
{
  "format": "PDFN",
  "version": 1,
  "paper": {"id": "1706.03762", "title": "Attention Is All You Need"},
  "layout": "inline",
  "preview": "side",
  "marks": {"1": [["Highlight", [0.12, 0.3], [0.4, 0.3]]]},
  "notes": [{
    "id": "n1",
    "page": 1,
    "at": 0.47,
    "author": "Alex Chen",
    "created": "2026-12-14T00:00:00Z",
    "strokes": [[[20, 15], [30, 60], [47, 18]]],
    "text": "Why attention?"
  }]
}
```

- Page numbers start at 1. Anchors are fractions of height from the top of the original displayed crop box, after rotation. Sort ascending by anchor and preserve array order for ties. Page pen and highlight points use normalized x and y in that same box. Modes are Pen and Highlight.
- Each note has a unique string ID within the document. Author is a self-entered display name, not a verified identity. Creation time is optional ISO 8601. Each stroke is an ordered polyline of x,y pairs measured from the top left of a writing area 1,000 units wide. Positive y grows downwards in the same units. The current implementation bounds y below 100,000 units. Text is a separate searchable transcription or user-entered note. Optional manual and dirty flags track corrections and new handwriting.
- Optional integer `transcribedStrokes` counts the leading strokes covered by the current transcript. It ranges from zero to the number of strokes. For older notes with text, the reader treats all existing strokes as covered. Manual corrections advance this count and subsequent recognition appends only new text.
- Optional note field `marginInk` accepts `small`, `medium` (default), `large` or `original`. Apply only in side views. Original uses the unmodified strokes. Other modes estimate left-to-right words by grouping stroke boxes into lines and splitting on horizontal gaps. At 1000 units of margin width, use 20 units of padding on each side and scale words uniformly by 1.3, 1.75 or 2.3 respectively. Wrap before a word would overflow and reduce an oversized word to fit on its own line. Preserve source line breaks where detected. Never overwrite the source paths with display coordinates. Segmentation is approximate and requires no transcription.
- Layout records the notebook default, inline or side. Each note can override the default with an optional `placement` of `inline` or `side`. Preview can be hidden, saved, inline or side. The CLI defaults to `saved`, respecting each placement. An explicit inline or side argument overrides all placements in the presentation without erasing saved preferences. Margin anchors follow preceding inline expansions. At a shared anchor, align the margin note with the top of the inline note. For inline, slice original content and marks at each anchor and offset all following portions by the note height. For side, keep the primary page intact, expand its width and stack notes in the margin without overlap. Render all strokes, author labels and transcript text. Extend the page as needed. Very large pages scale to fit 14,400 PDF units.
- An ordinary rendered PDF omits the PDFN payload. It still contains visible ink and searchable transcript text. Recomposition may change links, metadata, accessibility tags and text extraction order. Original PDF export preserves the exact input. No encryption or signature preservation is promised for generated presentations.
- The app creates a PDFN base on first download or on opening an older download. IndexedDB stores the base and the live manifest separately to avoid rewriting the PDF on every stroke. Export assembles the current state. Import uses a new local identifier, so importing a second copy never replaces an existing notebook. Threads and credentials are excluded.
- Use unencrypted, trusted PDFs. Very large files or long handwriting images can exceed tablet memory. The bundled Noto Sans font supports Latin, Greek and Cyrillic. Other scripts may display incompletely in the rendered PDF. The editable JSON retains Unicode. Handwriting transcription uses the configured image-capable AI provider only after opt-in. The CLI does not perform OCR.
