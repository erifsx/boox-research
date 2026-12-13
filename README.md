# Folio Ink 0.3

An Android arXiv reader designed for the Boox Note Air 5C. Requires Android 11 or newer and a current Android System WebView (Chromium 123+ recommended). This is a test build. Keep a separate copy of important notes.

## Screenshots

Portrait renders of the bundled interface in Chromium at 1860 × 2480. The briefing uses an arXiv response captured during testing. Actual e-paper colors and refresh behavior will differ.

| Research briefing | Reading and annotation | Offline library |
| --- | --- | --- |
| ![Recent papers](docs/Latest.png) | ![Highlighted abstract](docs/Annotated.png) | ![Saved paper](docs/Library.png) |

## Try it

1. Download [FolioInk.apk](https://github.com/erifsx/boox-research/releases/download/v0.3/FolioInk.apk) on the Boox. Open it from Files and allow that installer to install unknown apps if prompted. You can revoke the permission afterward. The test build SHA-256 is `6f38afce825055f3ce0a6e3c988e9d21366cf78f2f807b2d263de91a2f787e40`.
2. The sample edition starts with three older papers. Tap Refresh to fetch up to 40 newest submissions across the selected topics. Tap + Topics to replace the AI, language and machine learning categories with your categories or search phrases. Topics are combined with OR. Filters apply within this batch. arXiv updates on its own publication schedule.
3. Tap Save or Read paper to download a PDF. Reopen it in Library, including offline. Use Pan to scroll, the percentage button to zoom, or tap the page counter to jump. Pen and Highlight accept touch or stylus. Undo removes the last stroke on that page. Note stores one editable note per page.
4. Marks are local overlays, separate from the PDF, and keyed by arXiv version. There is no export, sync or native Boox low-latency pen integration. Uninstalling or clearing storage loses the library and marks. WebView storage limits apply to notes and strokes. PDFs are limited to 100 MB each.

## AI on the Boox

Install v0.3 over v0.1 or v0.2 without uninstalling. The app uses OpenAI’s [local client integration](https://developers.openai.com/siwc/token-sharing-open-source/). No companion computer, hosted relay, API key or manual prompt transfer is required for the direct flow. Availability depends on account and workspace permissions.

1. Open the sliders in the top right or choose **Summarize with AI** or **Ask AI** on a paper.
2. Tap **Continue with ChatGPT**, complete authorization in your system browser and allow ChatGPT plan usage. Return to Folio Ink after the browser callback. If Android stopped the app, start sign-in again. Use the saved account button for later sign-ins.
3. Review the prompt, select an available model and tap **Generate answer**. This sends the prompt to OpenAI using your ChatGPT plan, including permitted credits where enabled. Check [usage and limits](https://chatgpt.com/settings/usage). No AI request runs on refresh alone.
4. Read the response inside the app. Tap **Save to briefing** or **Save to page** to keep it. A refresh replaces the briefing. Page answers remain under Ask AI, separately from handwritten marks. The manual copy option remains available under Manual alternative.

The summary uses up to 650 characters per abstract in the active filter. A page prompt includes up to 22,000 characters of extracted text. Figures and handwriting are excluded. Prompts are editable before submission.

The system browser returns to a temporary loopback listener on this tablet. Folio Ink validates state, PKCE exchange, ID token signature and claims, and plan permission. Android Keystore protects credentials in encrypted app-private storage. Sign out of the selected account in settings to clear its tokens and attempt remote revocation. Registration labels and identifiers remain for subsequent logins. Saved papers and answers are shared locally across account switches.

[View the sign-in screen](docs/Ask.png)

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

For identity and stream checks, place [org.json 20240303](https://repo.maven.apache.org/maven2/org/json/json/20240303/json-20240303.jar) in /tmp/json.jar or set JSON_JAR. Run `bash test_plan.sh`. The UI test simulates authorization and generation. A live plan request has not been verified.
