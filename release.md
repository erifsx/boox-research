Install **FolioInk.apk** over Folio Reader 0.18 through 0.26. Keep your app data and start a new sign-in from Settings.

- Fixed the ChatGPT device identifier that triggered the ext_agent_host_id error. Verified the initial authorization redirect. Account consent and inference require a live account.
- Android requests unbuffered stylus events. Live ink draws incrementally, with vector strokes committed on lift. Physical BOOX latency still needs device testing.
- Inline notes follow the highlighted column on two-column text PDFs. The updated PDFN CLI honors saved columns on export. Scans and unusual layouts may use full width.

[Reader screenshot](https://github.com/erifsx/boox-research/blob/v0.27/docs/reader/columns27.png) · [Android tablet QA](https://github.com/erifsx/boox-research/actions/runs/49407780161)
