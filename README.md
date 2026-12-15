# Folio Ink 0.31

An Android arXiv reader designed for the Boox Note Air 5C. Requires Android 11 or newer and a current Android System WebView (Chromium 123+ recommended). This is a test build. Keep a separate copy of important notes.

[Design audit and before-and-after comparison](DESIGN.md)

**Updating from 0.18 through 0.30** — Install the APK over Folio Reader to keep your library.

### ChatGPT sign-in in 0.31

Open **Settings → AI → Continue with ChatGPT** and select an up-to-date browser installed on this tablet. This choice applies to one attempt and leaves your BOOX default browser alone. The list shows the browser name, version and Android package. Only choose a browser you trust.

If the OpenAI login page reports `.at is not a function`, an older browser engine is a likely cause. Return to Folio, tap **Cancel sign-in**, then **Choose browser**. Try the current Chrome or Firefox from Google Play. Start a fresh attempt on this device because the callback goes to the tablet and expires after four minutes. Keep Folio running. If the same page fails in both updated browsers, check [OpenAI service status](https://status.openai.com/) and report the browser names and versions without sharing sign-in URLs.

[Android tablet screenshot](docs/reader/tablet/browsers31.png) · [Three-button tablet test](https://github.com/erifsx/boox-research/actions/runs/49571378974)

### Full-screen reading in 0.30

Open a document to see the page alone. Tap an unmarked area near the center to show the top navigation, annotation tools, bookmark, and bottom controls together. Tap again in Pan to hide them. Android may show a first-use full-screen tip. It can temporarily reveal its own system bars with an edge swipe.

The handwriting pad suppresses Android text selection so a pause while writing will not select the nearby label. You can still select and edit the transcript.

[Full screen](docs/reader/tablet/reading30.png) · [After a tap](docs/reader/tablet/navigation30.png) · [Android tablet test](https://github.com/erifsx/boox-research/actions/runs/49420826977)

### Pinch to zoom in 0.29

In **Pan**, spread two fingers over a passage to enlarge it up to 300%. Pinch inward to return to **Fit width**. The page follows the midpoint of your fingers within its scroll limits. When visible, the footer shows the current percentage and offers fixed zoom levels. You can keep the toolbar hidden.

While enlarged, drag with one finger to pan and use **Highlight** to select text. Return to fit width for finger drag highlighting, edge taps and swipe turns. Finish editing a note before zooming.

[Zoomed page](docs/reader/tablet/pinch29.png) · [Fit width](docs/reader/tablet/fit29.png) · [Android tablet test](https://github.com/erifsx/boox-research/actions/runs/49417412165)

### Drag to highlight in 0.28

At **Fit width**, put your finger or stylus on a word and drag across the passage. Lift to choose a color or add a note. You can start at either end of the passage with the toolbar hidden. A quick horizontal finger flick turns the page. A vertical finger drag scrolls. When zoomed in, finger drags move the page and the **Highlight** tool lets you select text.

[Android tablet screenshot](docs/reader/tablet/drag28.png) · [Android 16 upgrade test](https://github.com/erifsx/boox-research/actions/runs/49414289462)

### Reader fixes in 0.27

- **ChatGPT sign-in** now sends the saved device UUID with the [required URI prefix](https://developers.openai.com/siwc/token-sharing-open-source/). Close the old error tab and start a fresh sign-in from Settings. You can keep your library and app data.
- **Handwriting** requests unbuffered stylus input from Android. During a stroke the editor draws only new segments on a temporary canvas. On lift it saves the vector path, groups rapid saves and starts the one-second transcription timer. Actual pen latency depends on the display, firmware and WebView.
- **Two-column PDFs** use the highlighted column for writing and display. The other column keeps its place until the text rejoins. The app looks for a gutter in the PDF text near the passage. Scans, complex figures and ambiguous layouts can still give full-width notes. Open an older annotated page in Folio before exporting to apply detection. PDFN stores the column for desktop rendering.

[Reader screenshot](docs/reader/columns27.png) from [SCHetch, Luo et al.](https://arxiv.org/abs/2612.19037v1) in the Chromium test harness · [Offline handwriting on Android](docs/reader/tablet/offline27.png) · [Android 16 tablet run](https://github.com/erifsx/boox-research/actions/runs/49407780161)

**Moving from 0.17** — This build installs alongside Folio Ink as **Folio Reader** (`io.erifsx.folioink.reader`). The previous signing key was lost in a workspace reset. Keep your old app installed. Use Export → Export PDFN there and Library → Import file here for each notebook. Check the imported notes before removing any old files. Chat histories and settings stay in the old app. Sign in again in the new one.

## Reading light

Show the controls and tap the **sun beside zoom** while reading any document. Drag a slider or tap − and + for one hardware step. The sheet leaves the page brightness unchanged until you adjust a control.

- On BOOX firmware exposing both channels, the panel shows **Brightness and Warmth** or **Cool light and Warm light**. Changes take effect immediately across the device. **Restore previous levels** returns both channels to their values when the panel opened.
- If the BOOX interface is unavailable, Folio uses Android window brightness. Manual levels are remembered across launches. **Use system brightness** clears the override. This fallback controls only the app window and depends on the device honoring Android brightness requests. If firmware rejects an adjustment, reopen the panel for Android brightness or use the device control center.

[Brightness and warmth](docs/reader/Light.png) · [Independent channels](docs/reader/Dual.png). Both previews use simulated BOOX hardware. Physical Note Air 5C behavior depends on firmware and remains unverified.

## Reader

In **Pan**, a center tap toggles all reader controls. Turning the page hides them. Tap a highlight or note to work on it directly. While using Pen or Highlight, tap **×** at the lower left to return to Pan and hide the controls.

| Reading | After a tap |
|---|---|
| ![Reading with an inline note](docs/reader/Reading.png) | ![Top navigation and annotation tools](docs/reader/Navigation.png) |

| [Select a passage](docs/reader/Passage.png) | [Add a note](docs/reader/Notes.png) | [Change type](docs/reader/Type.png) |
|---|---|---|
| ![Highlight palette](docs/reader/Passage.png) | ![Linked note](docs/reader/Notes.png) | ![Typography sheet](docs/reader/Type.png) |

Chromium tablet renders with a sample article. [Larger text](docs/reader/Reflow.png) · [Bookmarks](docs/reader/Bookmarks.png) · [Design review](DESIGN.md#reader-review-018)

Earlier Android 16 tablet captures · [Selection](docs/reader/tablet/passage.png) · [Preferences](docs/reader/tablet/preferences.png) · [Reflow](docs/reader/tablet/reflow.png) · [Reopened highlight](docs/reader/tablet/restored.png)

[Download the example notebook](docs/reader/FieldNotes.pdfn) and import it from Library to try the linked note, bookmark and reading preferences.

- In **Pan** at fit width, drag across text to highlight it, long press a single word, or tap an existing highlight. Pick Mint, Gold, Sky, Rose or Lilac. Tap **Add note** to write by hand. Enable **Text-only notes** in [note preferences](#pdfn-notebooks) to use the keyboard. A check mark identifies the chosen color. Selection uses estimated word positions on text PDFs. On scans, choose **Highlight** and drag a horizontal highlight over the relevant area.
- **Notebook → Highlights** opens the passage list. Delete attached notes before removing their highlight. Older notes without recorded selections keep their position with a short gold marker. Legacy freehand highlighting remains page ink.
- Show the controls and tap the ribbon at the top right to add or remove a bookmark. Jump with **Notebook → Bookmarks**. Bookmarks travel in editable PDFN.
- For EPUB, MOBI, HTML, RTF, DOC and DOCX, open **Aa**. Preview Serif, Sans or Mono, choose 11–26 pt, line spacing and margins, then tap **Apply**. Settings are per document. PDF and PDF-based notebooks keep their original layout and zoom. The bundled Noto Serif and Noto Sans Mono faces use the [SIL Open Font License](assets/NOTO-LICENSE.txt).
- Repagination can change page numbers, including the meaning of page citations in previous chats. The reader maps highlights and bookmarks to text positions and moves the linked notes. Freehand page drawings and approximate positions in older notebooks can shift. Export a backup before changing a heavily annotated document.

## Earlier screenshots

Android 16 tablet screenshots from 0.16

| [Author](docs/settings.png) | [AI](docs/providers.png) | [Search](docs/web.png) | [Sync](docs/sync.png) | [Imported HTML](docs/html-notes.png) |
|---|---|---|---|---|
| ![Profile](docs/settings.png) | ![Provider](docs/providers.png) | ![Web](docs/web.png) | ![Sources](docs/sync.png) | ![Note](docs/html-notes.png) |

Earlier portrait renders of the bundled interface in Chromium at 1860 × 2480. The briefing uses an arXiv response captured during testing. Actual e-paper colors and refresh behavior will differ.

| Research briefing | Reading and annotation | Offline library |
| --- | --- | --- |
| ![Recent papers](docs/Latest.png) | ![Highlighted abstract](docs/Annotated.png) | ![Saved paper](docs/Library.png) |

## Try it

1. Download [FolioInk.apk](https://github.com/erifsx/boox-research/releases/download/v0.31/FolioInk.apk) on the Boox. Open it from Files and allow that installer to install unknown apps if prompted. You can revoke the permission afterward. The test build SHA-256 is `6c03e24af5e4a793e2439b00d5df09c1f80828c32f53874cd5de08995dbee633`.
2. The sample edition starts with three older papers. Tap Refresh to fetch up to 40 newest submissions across the selected topics. Tap + Topics to replace the AI, language and machine learning categories with your categories or search phrases. Topics are combined with OR. Filters apply within this batch. arXiv updates on its own publication schedule.
3. Tap Save or Read paper to download a PDF. Reopen it in Library, including offline. At **Fit width** in **Pan**, tap the right edge or flick left to advance. Tap the left edge or flick right to go back. Use one finger on the paper. The outer 10% on each side accepts taps (48–96 CSS pixels). Vertical swipes scroll. When zoomed in, drag to pan in either direction. Page gestures are disabled while editing or using annotation tools. Pinch in Pan mode or use the footer menu to zoom, or tap the page counter to jump. Pen and Highlight accept touch or stylus. Undo removes recent ink or a highlight without attached notes. Tap near the center in Pan to show or hide the tools.
4. New downloads get a PDFN notebook automatically. Existing downloads convert on opening. Keep exported backups because uninstalling or clearing app storage removes the library and edits. Large papers can exceed device memory. The download cap is 100 MB. The reader uses WebView ink without native Boox pen acceleration.

## Books, articles and Word documents

Use **Library → Import file** for PDF, PDFN, EPUB, MOBI, HTML/HTM, RTF, DOC or DOCX. The app and [desktop CLI](PDFN.md#desktop-cli) convert non-PDF inputs locally into paginated text for reading, chat, handwritten notes and typed notes. PDFN also keeps the exact native file. **Notebook → Export → Original** recovers it. Choose rendered PDF to share visible annotations or PDFN to keep editing.

Use unencrypted, DRM-free files. Conversion targets EPUB spine text, MOBI books, static HTML, standard RTF text, Word 97–2003 documents and the DOCX main body. Images, formulas, tables, typography and page breaks may change or disappear. The bundled font covers Latin, Greek and Cyrillic. Limits include 100 MB input, 48 MB expanded markup and eight million characters. Large files may exhaust tablet memory earlier.

## Settings and web search

Open the sliders at the top right to set your display name, note format and transcription preference. The selected AI provider can receive new handwriting automatically. Turn on **Keep handwriting on this device** to always use offline recognition.

- **ChatGPT** uses browser sign-in as described below.
- **Claude** uses an Anthropic API key and Messages model ID.
- **OpenAI-compatible** uses a Chat Completions model ID, key and HTTPS API base such as `https://api.openai.com/v1`. Omit the final `/chat/completions`.

The selected service receives prompts, relevant excerpts and conversation context for AI requests. Ink transcription sends an image and requires a vision model. API billing is separate from ChatGPT. Use trusted endpoints. Android Keystore protects stored credentials. Re-enter secrets when changing endpoints.

### Search sources

Open **Settings → Search** and save after changing either control.

- **Enabled** makes a source available. Switch it off to stop new searches and hide it from the picker. Switching it back on restores its previous default choice. Web keeps its selected engine, SearXNG address and saved Tavily key. Only **Remove saved Tavily API key** clears the key.
- **Default** preselects an enabled source for search and chat. Only arXiv is selected initially. Use **Search sources** from the briefing or chat to change the selection for one search. Each checked service receives your search terms.

You can turn off all four sources and keep reading saved documents. Turning off arXiv also stops briefing refresh and related-paper searches. You can still open a specific paper or import a direct URL. Provider switches do not sign you out of your AI account.

[Android 16 restart test](https://github.com/erifsx/boox-research/actions/runs/49368190421) · [Paused](docs/search/tablet/paused.png) · [Filtered picker](docs/search/tablet/filtered.png) · [Restored](docs/search/tablet/restored.png) · [Search after re-enabling](docs/search/tablet/searching.png)

[0.24 Android 16 test](https://github.com/erifsx/boox-research/actions/runs/49351696078) · [Source settings](docs/search/tablet/providers.png) · [Live results](docs/search/tablet/results.png) · [Patents and discussions](docs/search/tablet/lower.png) · [In chat](docs/search/tablet/chat-search.png)

The emulator upgraded from 0.23, retained the selected sources after a force-stop and returned live matches from arXiv, Hacker News and Google Patents. Generic web search used a test response in the browser suite.

| Source | Results and setup |
|---|---|
| arXiv | Search papers by keyword or identifier. Read the PDF or attach it to chat. |
| Hacker News | Search stories through Algolia. Read the discussion or the linked HTTPS article when available. |
| Google Patents | Search publications and import the patent page or available PDF. This uses the Google Patents website’s undocumented search endpoint, which may change or rate-limit requests. |
| Web | Choose **SearXNG** with a trusted HTTPS instance that enables JSON search, or enter a **Tavily** API key. API charges may apply. |

Expand a group to see additional matches. A slow or unavailable source does not block the other groups. Paste a direct HTTPS URL to import a static HTML page or PDF up to 25 MB without sending it to search engines. Use the final URL since redirects are blocked. Login walls and JavaScript-only pages may prevent extraction.

| Defaults | Results | Chat |
|---|---|---|
| ![Search settings](docs/search/Providers.png) | ![Grouped search](docs/search/Search.png) | ![Chat search](docs/search/SearchChat.png) |

These Chromium renders use example data and a simulated AI response. Run `python3 test_search.py /path/to/folder/with/sample.html /tmp/search-output` to test selection, overrides, partial failures and chat attachments. An optional third argument points to a directory of captured responses named `arxiv` (Atom), `patents` and `hn` (JSON).

## Import from a server

Configure one location per protocol in Settings. Use **Library → Sync** and select a protocol to import supported files directly in that folder. Sync is manual, one-way and nonrecursive. Unchanged files are skipped. A changed remote version becomes another local copy, preserving your annotations. Detection uses location, name, size and modification time or S3 ETag. Changes with identical metadata can be missed. There are no uploads, background jobs, deletion propagation or merges.

- **SMB** uses a host, share, folder, username, password and optional domain. Use a trusted network or VPN. SMB signing protects integrity but does not encrypt file contents.
- **SFTP** uses password authentication. Verify the host public key independently and enter its algorithm and base64 key, for example `ssh-ed25519 AAAA…`, without a hostname or comment.
- **S3-compatible storage** accepts custom endpoints and the AWS regional default.

### S3-compatible storage

Open **Settings → Sync → S3-compatible storage**. Enter the provider’s HTTPS API endpoint without the bucket or folder. Enter the bucket, signing region, access key ID and secret separately. A folder prefix and session token are optional. Save settings, then choose **Library → Sync → S3-compatible storage**.

| Example service | Endpoint | Signing region | Bucket addressing |
|---|---|---|---|
| MinIO with HTTPS | `https://storage.example.org:9000` | Configured region, often `us-east-1` | Path |
| Cloudflare R2 | `https://ACCOUNT_ID.r2.cloudflarestorage.com` | `auto` | Path |
| DigitalOcean Spaces in NYC3 | `https://nyc3.digitaloceanspaces.com` | `nyc3` | Subdomain |
| Amazon S3 | Leave blank | Bucket region | Path or subdomain |

Use your provider’s exact endpoint and signing region. A blank region defaults to `us-east-1`. Path style requests `host/bucket/key`. Subdomain style requests `bucket.host/key` and needs a DNS hostname, a lowercase bucket without dots, and a certificate covering that subdomain. For self-hosting, use HTTPS with a certificate trusted by Android. Grant read-only access for listing the folder and fetching objects. The service must support ListObjectsV2, GetObject and Signature Version 4. Changing the configured source or addressing style can import additional copies.

[View the settings example rendered in Chromium](docs/S3.png)

## PDFN notebooks

Tap a highlight and choose **Add note** to write by hand. Set your display name on first use. The lower page moves down. The pad grows as you write. Tap **More room** to expand it manually. Scroll from the edge of the pad. Tap **Done** to collapse unused space. Tap a note to expand it and keep writing. Choose **Finish in margin** while writing, or **••• → Show in margin** on a saved note. **Show inline** returns it to its original position. While you write, notes temporarily appear inline to give you the full page width. **Done** restores the saved arrangement. The **Notebook** menu’s **Alongside** and **Split page** controls change the default for notes without an individual placement.

**Text-only notes** is off by default. Turn it on under **Settings → Profile** or **Notebook → Note preferences** and save. This applies across documents on this device, including replies to other authors. Existing notes keep their original format. Turn the option off to return to handwriting.

[Settings](docs/reader/Profile.png) · [Note preferences](docs/reader/Preferences.png)

With text-only notes enabled, tap a highlight, choose **Add note** and type. Use **Done** or **Finish in margin**, then **Edit text** to revise. These notes are searchable and need no pen, transcription or network access. [See typed notes](docs/TextNotes.png).

On desktop, the [PDFN CLI](PDFN.md#desktop-cli) can capture [handwriting](docs/DesktopInk.png) and add or edit typed notes. For example, to add a margin note halfway down page 2 of an exported notebook, run the following from the extracted CLI folder.

```sh
node cli/pdfn.mjs add book.pdfn updated.pdfn 2 0.5 side "Sam Lee" "Check the baseline."
```

In the margin, open **•••** and choose **Small**, **Medium** (default) or **Large** under **Handwriting**. The reader wraps words using gaps between strokes. Close words may stay together and wide gaps can split a word. Use **Original layout** for sketches, equations or unusual spacing. Expand the note to edit its untouched ink. [See the large setting](docs/Reflow.png).

Exports default to **As placed in notebook**. You can also force all notes to appear inline or alongside for a particular export. [See a mixed layout](docs/Mixed.png).

### Handwriting guides

[Android 16 tablet test](https://github.com/erifsx/boox-research/actions/runs/49348333088) · [Settings](docs/reader/tablet/guides.png) · [Dotted](docs/reader/tablet/dotted.png) · [Solid](docs/reader/tablet/solid.png) · [Expanded](docs/reader/tablet/grown.png) · [After the pause](docs/reader/tablet/advanced.png)

Open **Settings → Profile** or **Notebook → Note preferences**. Under **Handwriting guides**, choose **Plain** (default), **Solid** or **Dotted** and save. This device preference applies to new and existing handwritten notes while editing. The guides stay out of saved ink, margin previews, transcription images and exports.

| [Plain](docs/reader/Writing.png) | [Solid](docs/reader/Solid.png) | [Dotted](docs/reader/Dotted.png) |
|---|---|---|
| ![Plain pad](docs/reader/Writing.png) | ![Solid guides](docs/reader/Solid.png) | ![Dotted guides](docs/reader/Dotted.png) |

The pad grows below the pen as you reach the final two rows. If a stroke ends in the bottom two rows of the visible reader, the page moves up by up to three rows after two seconds. Another stroke, scrolling by hand or closing the editor cancels the pending movement. When there is already room on screen, the page stays still. [Timing research and design choices](DESIGN.md#handwriting-guides-and-timing--023)

### Automatic transcription

[0.25 Android 16 upgrade test](https://github.com/erifsx/boox-research/actions/runs/49361653636) · [Offline handwriting](docs/reader/tablet/offline25.png) · [One-second delay](docs/reader/tablet/preferences25.png)

[Earlier 0.22 tablet test](https://github.com/erifsx/boox-research/actions/runs/49346546607) · [During the pause](docs/reader/tablet/pending.png) · [Offline result](docs/reader/tablet/offline.png) · [Preferences](docs/reader/tablet/recognition.png)

The tablet recognized scripted strokes without a signed-in account. Provider tests used simulated responses. Run `python3 test_pdfn.py /path/to/1706.03762.pdf /tmp/timing --timing` to check debounce, manual edits and fallback.

Recognition starts **one second** after lifting the pen. Each new stroke restarts the wait. The two-second scroll delay runs independently. Shorter pauses can trigger more provider requests. **Done** closes the writing area without starting recognition early. Leave Folio open until the transcript appears. Ink saves independently.

- When signed in, Folio sends an image of the new strokes to the selected provider. Vision support is required. Each pause can use plan allowance or API credits.
- With no connected provider, no network or a failed provider request, Folio uses the bundled English PP-OCRv5 model. No initial model download is required. Print clearly and separate lines. Check cursive, equations and other languages carefully.
- To keep all recognition local, enable **Keep handwriting on this device** in **Settings → Profile** or **Notebook → Note preferences** before writing.
- Correct **Searchable text** directly. Folio appends later results in writing order and preserves previous text. A manual edit takes precedence over a pending result and marks the current ink as covered. Adding marks to older words or undoing an already transcribed stroke may require a text correction.

**Notebook → Find notes** searches author names and text in the current document.

Use **Notebook → Export** to choose the exact original, editable PDFN or a rendered PDF. **Force visible notes in PDFN** is on by default. Turn it off to leave ordinary viewer pages unmarked while keeping notes embedded. **Library → Import file** opens an independent editable copy. Notes by another author have a **Reply** action which inserts a separate note at the same point. Author names are self-reported. Sync imports separate copies. It does not merge annotations.

[Download desktop CLI](https://github.com/erifsx/boox-research/releases/download/v0.31/pdfn-cli.zip) · [Format and command reference](PDFN.md)

| Growing writing area | Inline | Alongside | Two authors |
|---|---|---|---|
| ![Writing](docs/reader/Writing.png) | ![Split page](docs/Inline.png) | ![Margin](docs/Alongside.png) | ![Authors](docs/Authors.png) |

The screenshots use scripted strokes, an example transcript and fictional author labels. The Android file picker, real handwriting recognition and physical pen performance still need testing on a device.

Folio Ink, the PDFN implementation and CLI are open source under [Apache 2.0](LICENSE). See [bundled dependency notices](assets/THIRD-PARTY.txt). The desktop CLI runs locally with Node.js 22.7+ and has no installation dependencies outside the extracted folder.

## AI on the Boox

The app uses OpenAI’s [local client integration](https://developers.openai.com/siwc/token-sharing-open-source/). No companion computer, hosted relay, API key or manual prompt transfer is required for the direct flow. Availability depends on account and workspace permissions.

1. Open the sliders in the top right or choose **Summarize with AI** or **Paper chat** on a paper.
2. Tap **Continue with ChatGPT**, choose a browser on this device, complete authorization there and allow ChatGPT plan usage. Return to Folio Ink after the browser callback. If Android stopped the app, start sign-in again. Use the saved account button for later sign-ins.
3. In **Paper chat**, type your first question and tap **Send**. Continue in the same thread on any page. Each question and answer saves automatically on this device under the paper’s arXiv identifier and version. Reopen the paper and tap **Paper chat** to resume. Tap a citation such as [p. 3] to check the PDF. Model citations can be wrong.
4. **Delete chat** deletes only the selected conversation. Older v0.3 answers are still available on their original page. In-app threads are local, shared by users of this app installation and separate from ChatGPT website history. Uninstalling or clearing app data deletes them.
5. For the feed, review the prompt, select a model, tap **Generate answer**, then **Save to briefing**. A refresh replaces the briefing.

[See the paper chat screenshot with simulated replies](docs/Chat.png)

Sending uses your plan allowance or permitted credits. Check [usage and limits](https://chatgpt.com/settings/usage). On the first question the app extracts PDF text locally. Each message includes the current question, paper title, abstract, and up to 48,000 characters of excerpts prioritized by reading page, pages mentioned and keyword matches. It includes up to 24,000 characters of recent conversation and preserves the opening question and part of the first reply for long threads. Figures, handwriting, notes and unselected PDFs are excluded. Scanned pages without text may have no usable context. The feed summary uses up to 650 characters per abstract.

The selected browser returns to a temporary loopback listener on this tablet. Folio Ink validates state, PKCE exchange, ID token signature and claims, and plan permission. Android Keystore protects credentials in encrypted app-private storage. Sign out of the selected account in settings to clear its tokens and attempt remote revocation. Registration labels and identifiers remain for subsequent logins. Saved papers and answers are shared locally across account switches.

[View the sign-in screen](docs/Ask.png)

## Conversational search

Tap **Find papers** on the briefing to open a research chat from the right edge. Ask for papers on a topic and narrow the search with follow-ups. In **Paper chat**, try “Find replication studies that question this paper’s conclusions.” The model can use the current paper and conversation to choose search terms. Searches use your saved defaults. Ask for a specific enabled source to narrow the request, for example “Find Google Patents and Hacker News discussions about solar cells.” Selected services receive search terms derived from the conversation. Search and ranking can use two model requests under your plan.

For papers, Folio Ink checks suggestions against returned arXiv records. Ranking uses abstract excerpts, so review evidence before concluding that papers disagree. Tap **Add to chat** to download a suggested PDF, attach it for future questions and keep it in your library. **Read paper** opens that paper in its own reader.

Each paper and the main page have separate chat histories. Closing the drawer keeps your active conversation. **New chat** starts with no attached papers and keeps the previous thread in **History**. Select an older conversation to resume it with its attachments. Existing v0.5 threads are available as the first chats. History is local to this app installation.

| Main page | Dissent search | History |
| --- | --- | --- |
| ![Research chat](docs/Discovery.png) | ![Evidence search](docs/Dissent.png) | ![Thread picker](docs/History.png) |

These interface renders use simulated model responses and recorded arXiv results.

## Delete chat history

Open **History** in Paper chat or Research chat. Each action asks for confirmation.

- **Delete** beside a thread removes that conversation. The active thread remains open unless you delete it.
- **Delete all chats for this paper** or **Delete all main-page chats** clears only that history.

Deletion removes the selected local messages, recommendations, drafts and attachment links. It keeps downloaded PDFs, notes, highlights and older standalone page answers. It does not delete data from ChatGPT or other devices. If a selected chat has a pending request, wait for it to finish before deleting.

[History controls](docs/History.png) · [Paper confirmation](docs/DeletePaper.png) · [Main-page confirmation](docs/DeleteMain.png)

## Compare papers

Type **@** in Paper chat and choose a title from your library or feed. Search by title, first author or arXiv ID. **Find related papers** starts a relevance-ranked arXiv search with suggested keywords. Edit them and tap **Related works** to refine the results. **Critiques & replications** looks for words like replication, critique and limitations. Results are candidates for review. A keyword match alone does not establish disagreement.

Expand abstracts and tap **Add** to download a PDF. Up to four extra papers stay attached per chat. On Send, each adds its title, abstract and up to 12,000 characters of PDF excerpts, including its opening page when readable. Larger contexts can use more plan allowance. Tap an additional paper’s citation to preview the referenced page. Verify citations against the original.

Tap × on a paper to remove its excerpts from future requests. Previous exchanges can still mention that work. Delete chat removes the thread and attachments while keeping downloaded papers in your library.

| Mention | Search | Comparison with simulated replies |
| --- | --- | --- |
| ![Mention](docs/Mention.png) | ![Related](docs/Related.png) | ![Comparison](docs/Compare.png) |

## Build from source

On Linux with Java 21, curl, unzip, zip and OpenSSL installed, obtain the Android SDK components under the Android SDK license and the Eclipse compiler. The expected folder layout matches these archives.

```sh
export SDK="$PWD/../folio-sdk"
mkdir -p "$SDK"
for file in platform-35_r02 build-tools_r35_linux; do
  curl -fSL "https://dl.google.com/android/repository/$file.zip" -o "$SDK/$file.zip"
  unzip -qo "$SDK/$file.zip" -d "$SDK"
done
curl -fSL https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.39.0/ecj-3.39.0.jar -o "$SDK/ecj.jar"
bash build.sh
```

The build packages ONNX Runtime Android 1.22.0 using tools/ocr.sh and verifies the runtime and [bundled model](assets/ocr/README.txt) hashes. The build fetches pinned Maven dependencies using tools/network.sh and verifies network.lock hashes. The parser bundle is checked in. To rebuild it with npm and esbuild, run `bash tools/parsers.sh`.

Set KEYSTORE and KEY_PASS to reuse your own signing key for future builds. The default generates a temporary test key. A build signed with a different key cannot update the published APK in place. Signing secrets are excluded from source. Bundled PDF.js 4.10.38 is distributed under the Apache 2.0 license in assets/PDFJS-LICENSE.txt.

## Checks

[Android 16 upgrade, handwriting and text-only preference after restart](https://github.com/erifsx/boox-research/actions/runs/49344432993) · [Writing pad](docs/reader/tablet/handwriting.png) · [Note preferences](docs/reader/tablet/note-preferences.png)

[Android 16 upgrade and tap navigation test](https://github.com/erifsx/boox-research/actions/runs/49342515047) · [Reading](docs/reader/tablet/reading.png) · [Tools](docs/reader/tablet/navigation.png) · [Inline note](docs/reader/tablet/notes.png)

[Android 16 upgrade and brightness test](https://github.com/erifsx/boox-research/actions/runs/49338313866) · [Manual brightness](docs/reader/tablet/manual.png) · [0.19 reading view](docs/reader/tablet/focus.png) · [System brightness](docs/reader/tablet/system.png)

Run `python3 test_light.py /tmp/reader-light` to exercise the light controls with a simulated Android bridge. Compile `Frontlight.java` and `FrontlightTest.java` with `javac -d /tmp/light-tests Frontlight.java FrontlightTest.java`, then run `java -ea -cp /tmp/light-tests io.erifsx.folioink.FrontlightTest`. The mock controller checks channel choices, ranges and rejected writes. For background on firmware interfaces, see the [Onyx sample](https://github.com/onyx-intl/OnyxAndroidDemo/blob/ec512c79c0d39c1e294214d36580ce4c914bbea6/doc/FrontLightController.md) and [Android device support in KOReader](https://github.com/koreader/android-luajit-launcher/tree/e1ae6a9/app/src/main/java/org/koreader/launcher/device/lights).

[Android tablet checks](https://github.com/erifsx/boox-research/actions/runs/49335936131) cover import, typography, notes, highlights and bookmark persistence.

Run `node test_passages.mjs` for exact word ranges through three font changes, color, bookmarks and PDFN validation. Passing the six-file fixture folder as an argument also exercises typography for each import type. Run `python3 test_reader.py /path/to/1706.03762.pdf /tmp/reader` for browser interaction and screenshots.

The [0.17 tablet run](https://github.com/erifsx/boox-research/actions/runs/49330185200) exercises S3 settings. After building, use the same Java and JSON setup as test_services.sh and install `moto[server]==5.1.16` in a Python environment. Run `python test_s3.py` for loopback HTTPS tests with independent Botocore signature verification, folder listing and file download in both addressing modes. Provider examples above are configuration guidance. Live accounts were not used.

The [Android 16 emulator workflow](https://github.com/erifsx/boox-research/actions/runs/49326958636) installs the signed release candidate on a clean tablet. Its [UI script](https://github.com/erifsx/boox-research/blob/97fe685/qa/expanded.py) covers author settings, HTML import, typed margin notes, native export and saving a public URL. The [SMB integration run](https://github.com/erifsx/boox-research/actions/runs/49325436768) exercises signed file access against a temporary Samba share on Linux. Paid provider accounts, personal storage servers and physical Boox hardware still need testing.

With Python Playwright and /usr/bin/chromium installed, run `python3 test_ui.py /path/to/1706.03762.pdf /path/to/output` using the PDF from https://arxiv.org/pdf/1706.03762. An optional third argument accepts an arXiv Atom response for the starter topics. The UI test simulates the Android bridge. Real-device Android behavior, Boox pen latency and external browser sign-in remain unverified.

For identity and stream checks, place [org.json 20240303](https://repo.maven.apache.org/maven2/org/json/json/20240303/json-20240303.jar) in /tmp/json.jar or set JSON_JAR. Run `bash test_plan.sh`. The UI test simulates authorization and generation. A live plan request has not been verified.

Run `node test_context.mjs` with Node 22.7 or later to verify long-thread history, page selection and unreadable PDF handling.

To exercise the optional multi-paper UI test, append three fixture paths after the feed XML argument in order. Use the arXiv related results for attention AND transformer with 2209.15001v3 first, the critique results XML and the PDF for 2209.15001v3.

Run `node test_history.mjs` to check chat deletion boundaries and active thread selection.

Run `node test_pdfn.mjs` for file validation, rotation and layout checks. Run `python3 test_pdfn.py /path/to/1706.03762.pdf /tmp/ink-output` for the reader and export tests with simulated Android storage access and transcription. Package the standalone CLI with `bash cli/package.sh /tmp/pdfn-cli.zip`.

Run `bash test_services.sh` for provider and credential checks. Supply sample.doc, sample.docx, sample.epub, sample.mobi, sample.rtf and sample.html in one folder and run `bash test_documents.sh /path/to/folder` with Poppler installed for CLI round trips. Run `python3 test_imports.py /path/to/folder /tmp/import-results` for browser integration with simulated services and `python3 test_draw.py book.pdfn /tmp/pad.png` to check the CLI drawing pad.
