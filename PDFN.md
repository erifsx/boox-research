# PDFN 1

PDFN is Folio Ink’s experimental, open PDF extension. A `.pdfn` file is a PDF containing an ordinary page presentation and two embedded files. It is a project format, with no claim of registration or support from third-party readers. Some viewers require a copy renamed to `.pdf`. PDF optimizers and print-to-PDF can strip attachments.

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

For a keyboard-only workflow, use `add` with the input and output paths, page number starting at 1, vertical position from 0 (top) to 1 (bottom), placement (`inline` or `side`), author and text. Use `edit` with the paths, note ID and replacement text. Both commands accept `-` as the text argument to read UTF-8 standard input, including paragraphs. Edits retain attribution and placement. The CLI refuses to replace handwritten notes. Open the resulting file with **Library → Import PDFN** and choose the same display name to continue editing. Each import creates a separate copy.

Text-only notes use `"kind":"text"`, a `text` string and an empty `strokes` array. Readers can display them without handwriting recognition. The optional kind field leaves PDFN 1 compatible with earlier readers. The CLI renders a visible preview and keeps the original PDF and editable data.

Use distinct destination paths. The CLI refuses to overwrite existing files. `render` produces a presentation PDF. `force` additionally retains the original and the editable payload in PDFN. `notes` writes the manifest as JSON. Search matches typed text, transcript or author, case-insensitively. Import initializes an unannotated document. The renderer and CLI share assets/pdfn.mjs with the Android reader.

## Container

The PDF catalog's Names → EmbeddedFiles → Names array pairs filenames with file specifications. Each EF → F stream carries the corresponding bytes. PDFN 1 writers use a flat name tree with exactly these two entries.

| File | Contents |
|---|---|
| original.pdf | Byte-for-byte source PDF including all source pages. |
| pdfn.json | UTF-8 JSON with format, version, bibliographic metadata and editable layers. |

The original is authoritative. The container’s visible pages are a generated presentation. Never re-render from those pages, which would duplicate the notes. A hidden preview still **contains** the notes. For a clean copy, explicitly export the original. Only share papers you have permission to redistribute.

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
- Optional note field `marginInk` accepts `small`, `medium` (default), `large` or `original`. Apply only in side views. Original uses the unmodified strokes. Other modes estimate left-to-right words by grouping stroke boxes into lines and splitting on horizontal gaps. At 1000 units of margin width, use 20 units of padding on each side and scale words uniformly by 1.3, 1.75 or 2.3 respectively. Wrap before a word would overflow and reduce an oversized word to fit on its own line. Preserve source line breaks where detected. Never overwrite the source paths with display coordinates. Segmentation is approximate and requires no transcription.
- Layout records the notebook default, inline or side. Each note can override the default with an optional `placement` of `inline` or `side`. Preview can be hidden, saved, inline or side. The CLI defaults to `saved`, respecting each placement. An explicit inline or side argument overrides all placements in the presentation without erasing saved preferences. Margin anchors follow preceding inline expansions. At a shared anchor, align the margin note with the top of the inline note. For inline, slice original content and marks at each anchor and offset all following portions by the note height. For side, keep the primary page intact, expand its width and stack notes in the margin without overlap. Render all strokes, author labels and transcript text. Extend the page as needed. Very large pages scale to fit 14,400 PDF units.
- An ordinary rendered PDF omits the PDFN payload. It still contains visible ink and searchable transcript text. Recomposition may change links, metadata, accessibility tags and text extraction order. Original PDF export preserves the exact input. No encryption or signature preservation is promised for generated presentations.
- The app creates a PDFN base on first download or on opening an older download. IndexedDB stores the base and the live manifest separately to avoid rewriting the PDF on every stroke. Export assembles the current state. Import uses a new local identifier, so importing a second copy never replaces an existing notebook. Threads and credentials are excluded.
- Use unencrypted, trusted PDFs. Very large files or long handwriting images can exceed tablet memory. The bundled Noto Sans font supports Latin, Greek and Cyrillic. Other scripts may display incompletely in the rendered PDF. The editable JSON retains Unicode. Handwriting transcription uses the connected ChatGPT plan only after opt-in. The CLI does not perform OCR.
