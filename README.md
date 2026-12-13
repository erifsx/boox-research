# Folio Ink 0.2

An Android arXiv reader designed for the Boox Note Air 5C. Requires Android 11 or newer and a current Android System WebView (Chromium 123+ recommended). This is a test build. Keep a separate copy of important notes.

## Screenshots

Portrait renders of the bundled interface in Chromium at 1860 × 2480. The briefing uses an arXiv response captured during testing. Actual e-paper colors and refresh behavior will differ.

| Research briefing | Reading and annotation | Offline library |
| --- | --- | --- |
| ![Recent papers](docs/Latest.png) | ![Highlighted abstract](docs/Annotated.png) | ![Saved paper](docs/Library.png) |

## Try it

1. Download [FolioInk.apk](https://github.com/erifsx/boox-research/releases/download/v0.2/FolioInk.apk) on the Boox. Open it from Files and allow that installer to install unknown apps if prompted. You can revoke the permission afterward. The test build SHA-256 is `e45f9bb9c0804b4c9871f3ef41a4b8c317722dc54c8f2861a7d004a4e90dd3ba`.
2. The sample edition starts with three older papers. Tap Refresh to fetch up to 40 newest submissions across the selected topics. Tap + Topics to replace the AI, language and machine learning categories with your categories or search phrases. Topics are combined with OR. Filters apply within this batch. arXiv updates on its own publication schedule.
3. Tap Save or Read paper to download a PDF. Reopen it in Library, including offline. Use Pan to scroll, the percentage button to zoom, or tap the page counter to jump. Pen and Highlight accept touch or stylus. Undo removes the last stroke on that page. Note stores one editable note per page.
4. Marks are local overlays, separate from the PDF, and keyed by arXiv version. There is no export, sync or native Boox low-latency pen integration. Uninstalling or clearing storage loses the library and marks. WebView storage limits apply to notes and strokes. PDFs are limited to 100 MB each.

## AI on the Boox

No computer, server, or API key is required. Install v0.2 over v0.1 to retain local data. Old pairing settings are removed at launch.

1. Tap **Summarize with AI** for the papers in the active filter, or **Ask AI** on a PDF page and then **Review prompt**.
2. Review and edit the prompt. The summary uses short abstract excerpts. The reader uses up to 22,000 characters of extracted page text. Figures and handwriting stay out of the prompt.
3. Choose **Copy & open Codex** or **Copy & open ChatGPT**. The app copies your prompt to the Android clipboard and opens the selected service. Sign in there with your account, paste and send. Access and usage limits depend on your plan.
4. Copy the answer and return to Folio Ink. Paste into Response and save. If Android closed the reader, reopen the same prompt to paste. A new summary replaces the briefing until the next refresh. A saved page answer is available under Ask AI, separately from handwritten marks and notes.

[View the prompt and response screen](docs/Ask.png)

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

Set KEYSTORE and KEY_PASS to reuse your own signing key for future builds. The default generates a temporary test key. A build signed with a different key cannot update the published APK in place. Signing secrets are excluded from source. Bundled PDF.js 4.10.38 is distributed under the Apache 2.0 license in assets/PDFJS-LICENSE.txt.

## Checks

With Python Playwright and /usr/bin/chromium installed, run `python3 test_ui.py /path/to/1706.03762.pdf /path/to/output` using the PDF from https://arxiv.org/pdf/1706.03762. An optional third argument accepts an arXiv Atom response for the starter topics. The UI test simulates the Android bridge. Real-device Android behavior, Boox pen latency and external browser sign-in remain unverified.
