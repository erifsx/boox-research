# Folio Ink 0.1

An Android arXiv reader designed for the Boox Note Air 5C. Requires Android 11 or newer and a current Android System WebView (Chromium 123+ recommended). This is a test build. Keep a separate copy of important notes.

## Screenshots

Portrait renders of the bundled interface in Chromium at 1860 × 2480. The briefing uses an arXiv response captured during testing. Actual e-paper colors and refresh behavior will differ.

| Research briefing | Reading and annotation | Offline library |
| --- | --- | --- |
| ![Recent papers](docs/Latest.png) | ![Highlighted abstract](docs/Annotated.png) | ![Saved paper](docs/Library.png) |

## Try it

1. Download FolioInk.apk on the Boox. Open it from Files and allow that installer to install unknown apps if prompted. You can revoke the permission afterward. The test build SHA-256 is `c46d74a35affb4e2cf75617fa8307e269ef260259d257c17b6b4927a8ff95f88`.
2. The sample edition starts with three older papers. Tap Refresh to fetch up to 40 newest submissions across the selected topics. Tap + Topics to replace the AI, language and machine learning categories with your categories or search phrases. Topics are combined with OR. Filters apply within this batch. arXiv updates on its own publication schedule.
3. Tap Save or Read paper to download a PDF. Reopen it in Library, including offline. Use Pan to scroll, the percentage button to zoom, or tap the page counter to jump. Pen and Highlight accept touch or stylus. Undo removes the last stroke on that page. Note stores one editable note per page.
4. Marks are local overlays, separate from the PDF, and keyed by arXiv version. There is no export, sync or native Boox low-latency pen integration. Uninstalling or clearing storage loses the library and marks. WebView storage limits apply to notes and strokes. PDFs are limited to 100 MB each.

## Optional subscription features

The tablet works independently for browsing and annotating. AI requires a computer running the companion whenever you ask. Use your own trusted computer and a private network. Never paste a ChatGPT password, API key or Codex access token into the app.

1. On that computer, install Python 3.10+ and the current [Codex CLI](https://developers.openai.com/codex/cli/). Run `codex login` and sign in with ChatGPT on a plan with Codex access. Verify with `codex login status`. Subscription usage limits apply.
2. Run `python3 companion.py` from this folder. Leave the terminal open. It prints a random pairing token that changes on restart. The server listens only on 127.0.0.1 port 8765.
3. One way to connect privately is to install Tailscale on the computer and tablet, join both to your private network and run `tailscale serve http://127.0.0.1:8765` on the computer. Follow Tailscale's instructions to enable HTTPS if needed. Keep Serve running. Avoid public forwarding. Only share the pairing token with your tablet.
4. In Folio Ink, tap the sliders at top right. Enter the private HTTPS URL shown by Serve and the pairing token. Save settings. The token is stored in app-private WebView storage. Clear the token and save to disconnect.
5. Tap Summarize with Codex for an overview across the whole batch. Ask Codex in the reader sends the current page's extracted text, title, page number and question. Images, scanned content, other pages and handwritten marks are excluded. Check important claims against the PDF. Requests run as ephemeral, read-only Codex CLI sessions with shell and web search disabled. The companion processes one request at a time.
6. A 401 means the token does not match. A 502 means the CLI failed or timed out. Check the installed CLI version, sign-in and usage limits. Stop the companion and Serve with Ctrl-C when done.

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

Set KEYSTORE and KEY_PASS to reuse your own signing key for future builds. The default generates a temporary test key. A build signed with a different key cannot update the emailed APK in place. Signing secrets are excluded from source. Bundled PDF.js 4.10.38 is distributed under the Apache 2.0 license in assets/PDFJS-LICENSE.txt.

## Checks

Run `python3 test_companion.py` for local authentication and routing tests with a mocked CLI. With Python Playwright and /usr/bin/chromium installed, run `python3 test_ui.py /path/to/1706.03762.pdf /path/to/output` using the PDF from https://arxiv.org/pdf/1706.03762. An optional third argument accepts an arXiv Atom response for the starter topics. The UI test simulates the Android bridge. Real-device Android behavior, Boox pen latency and live subscription responses remain unverified.
