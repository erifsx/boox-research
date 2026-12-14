# Search provider switches · 0.26

The switch at the end of each row controls availability. The checkbox beside it controls the default selection. Switching a source off dims its checkbox and preserves the check mark. The search picker shows only enabled sources. Credential removal stays a separate action.

# Handwriting timing · 0.25

Recognition starts one second after pen-up for both connected and offline providers. The pad can still advance after two seconds near its lower edge. Both timers run from the same lift. Starting another stroke cancels the waits. One second follows the Google and Microsoft samples linked below. It may increase provider usage for writers who pause between words.

# Search sources · 0.24

The briefing and chat use the same picker. Checkboxes show that several sources can run together. Save defaults once under Search. Changes inside the picker apply to that session. Each service owns a collapsible group and reports its own loading, empty or error state. The first result stays visible so a long list from one index does not push every other source out of reach.

Hacker News distinguishes the discussion from the linked article. Google Patents offers the publication page and the PDF when present. Inside chat, these actions explicitly add the selected document to the conversation.

# Handwriting guides and timing · 0.23

**Original 0.23 timing** — Expand immediately, move the page after two seconds of inactivity near its lower edge, then start recognition at three seconds. These timings are starting points for BOOX testing. The sources below do not establish an optimal e-ink scroll delay.

- [Lifts and stops in proficient and dysgraphic handwriting](https://doi.org/10.1016/j.humov.2013.11.005) separates pen lifts from motionless contact. The experiment involved a single word and found shorter lifts for adults. Folio waits for pen-up so a writer can pause mid-stroke without moving the page.
- [In a split second](https://doi.org/10.3389/fpsyg.2022.1052264) reports an average pause of about 400 ms in a school handwriting task and cautions that the conventional two-second research threshold has limited empirical support. That population and task differ from adult note-taking.
- [Goodnotes Auto-Advance](https://support.goodnotes.com/hc/en-us/articles/7353756826383-Write-with-the-Zoom-Window) uses position and continued writing in a designated zone. Folio uses proximity to the visible bottom and a cancellable pause. It moves in one step to reduce refreshes and leaves the last line visible.
- [Google ML Kit](https://github.com/googlesamples/mlkit/blob/master/android/digitalink/app/src/main/java/com/google/mlkit/samples/vision/digitalink/recognition/StrokeManager.java) and [Microsoft's ink recognition example](https://learn.microsoft.com/en-us/windows/apps/design/input/convert-ink-to-text) both illustrate one-second timers. Version 0.23 gave writers three seconds to finish words and group strokes before a potentially billable request. The scroll and transcription timers run independently from the same lift. Resuming writing resets both.

Run `python3 test_pdfn.py /path/to/1706.03762.pdf /tmp/guides --guides` for guide styles, growth and cancellation. Use `--timing` for the separate recognition checks. On the physical tablet, check for accidental page movements between words and whether the next line remains comfortable to reach.

# Handwriting review · 0.22

In 0.22, a three-second pause started recognition automatically. Closing the pad leaves the timer running. The transcript updates in place so the page and pen position stay stable. Manual corrections take priority over pending results. The profile and notebook both offer local recognition for readers who want to keep ink on the device.

# Note input review · 0.21

Selecting a passage used to give the keyboard first billing and ask for an input method every time. A single **Add note** action now opens a lined writing area by default. The pen or type icon reflects the saved choice. The same preference is available from the profile and the notebook.

Replies use the current reader’s choice. Opening an existing note preserves its original editor. Version 0.21 used a separate transcription opt-in.

[Handwriting](docs/reader/Writing.png) · [Note preferences](docs/reader/Preferences.png)

# Reader review · 0.30

The document fills the screen when opened or resumed. In Pan, one center tap reveals the top bar, tools, bookmark and footer. A second tap or a page turn hides them together. The lower-left close button also exits the active drawing tool. A saved highlight opens its own actions when tapped.

Zoom, vertical scrolling and writing keep the controls in their current state. The reader requests immersive mode on Android while the controls are hidden. Changes in system bar height resize the reading area without reloading the page.

[Default view](docs/reader/Reading.png) · [Tools visible](docs/reader/Navigation.png)

# Folio Ink design review · 0.13

Reading and writing should feel like working on the same sheet of paper. The main design test is whether you can return to a passage, mark it, ask a question and keep reading without losing your place.

## The same notebook in three views

Left to right, the previous reader, the revised reader and Read only mode.

[![Comparison of note layouts](docs/Review13.png)](docs/Review13.png)

| Priority | Finding | Repair | Evidence |
| --- | --- | --- | --- |
| High | Eleven toolbar actions competed for attention. The old zoom button showed the next value, which looked like the current magnification. | Group seven primary controls by task. Put page notes, author, layout and search under Notebook. Show the current zoom beside navigation and disable impossible page turns. | [Reader](docs/Reader.png) · [Notebook](docs/Notebook.png) |
| High | Margin notes left about 58% of the sheet for the paper. Placement buttons appeared before note content. | At 930 CSS pixels wide, give the paper 617 pixels, up from about 536. Put author and date first, then content and actions. Let notes grow vertically. | [Before](docs/BeforeNotes.png) · [After](docs/TextNotes.png) |
| High | Pen and editing controls remained active during long reading sessions. | Read only hides the header and note actions, returns touch to pan, and keeps zoom and page navigation available. At 930 × 1240, usable height grows from 1061 to 1180 pixels. | [Reading](docs/Focus.png) · [Reading with notes](docs/FocusNotes.png) |
| Medium | Finding a saved paper required scanning summaries and imported file IDs. | Search locally by title, author or arXiv ID. Show the last open page and total, once opened in this release. Remove generated identifiers and redundant Save actions. | [Library](docs/Library.png) |
| Medium | Topic controls, paper actions and headings competed visually. | Separate navigation from filtering. Place Save by the publication date and Read paper next to the abstract. Keep the archive sample visibly distinct from refreshed results. | [Briefing](docs/Briefing.png) · [Refreshed](docs/Latest.png) |
| Medium | Chat used a moving drawer, heavy borders and multiple competing shapes. | Keep the side panel, remove motion, group the composer, and distinguish questions and answers by position and explicit labels. | [Chat with simulated replies](docs/Chat.png) |

## Verification and remaining tradeoffs

Chromium renders at 930 × 1240 CSS pixels with 2× capture. Checked toolbar overflow at 390, 420, 540, 768, 800, 930 and 1240 pixels wide. Narrow layouts use a second row. The full-width paper remains the best choice for dense two-column articles. Zoom is available with margin notes. The narrower margin can make long notes taller.

The UI tests exercise zoom, reading mode, page navigation, library search, annotation, note placement, chat history and PDFN interchange. Android transport, transcription and chat responses are simulated. Check pen latency, ghosting, daylight contrast and on-screen keyboard behavior on a physical Note Air 5C. Screenshots do not measure those properties.

## Reader review 0.18

The supplied tablet photos show three useful patterns. A highlight owns the note actions, a ribbon indicates the saved page, and typography opens at the bottom while the reading material stays visible.

The first review used the rendered passage, inline note, reflow, bookmark and type screens. It found a hint obscuring the footer, an oversized permanent toolbar, a preview that included the page number, and an easy way to duplicate highlights by tapping twice.

- The [passage palette](docs/reader/Passage.png) follows the selected line. The five colors have text alternatives and a check mark. Creating a highlight returns the reader to Pan so the next touch can scroll or reopen the same selection.
- The [reading page](docs/reader/Notes.png) gives chat and navigation equal emphasis. Export lives in Notebook. A tap edits the note, and the overflow button reveals placement and handwriting controls. The colored rule ties each note to its selection.
- The [type sheet](docs/reader/Type.png) previews the document’s own words. Only Apply repaginates the full text, limiting redraws on color e-paper. [Larger text](docs/reader/Reflow.png) also increases the inline note size.
- The [ribbon and bookmarks](docs/reader/Bookmarks.png) keep the current page one tap away. Read only hides the top controls.

Physical contrast, refresh artifacts and pen latency still need review on the Note Air 5C.
