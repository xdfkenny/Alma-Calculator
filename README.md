# Alma Gradebook

A local-first Chrome extension for [Colegio Internacional de Caracas](https://ciccaracas.getalma.com/) students who want a clearer view of their Alma grades, IB Diploma projection, and GPA across school years.

The dashboard syncs the classes and mastery grades that are already visible in Alma. Nothing is sent to a third-party server, and credentials never leave the browser profile.

> Not affiliated with Alma or the International Baccalaureate Organization. GPA conversions are planning tools, not official IB results.

## Features

- **One dashboard for the whole picture** — GPA, average, included credits, IB points, diploma status, and school-year trend in one popup.
- **Three academic tracks**
  - **Full IB Diploma** — six subjects, core points, HL/SL shape, and the 24-point award conditions.
  - **IB Course Certificate** — individual IB course totals and a certificate GPA.
  - **School / MYP** — MYP criteria levels and school percentage grades.
- **Per-course IB Certificate option** — a DP course can be marked as an IB Certificate course so it builds certificate totals without counting toward the full diploma.
- **Accurate DP conversion** — uses CIC's published 1–7 grading key instead of a made-up score ratio.
- **MYP support** — sums criteria A–D out of 32 and converts to the MYP 1–7 final grade.
- **GPA that can be explained** — credit-weighted, with per-course include/exclude, program, HL/SL, credit, credit-area, counts-for-diploma, and 1–7 override controls.
- **1–7 grade average** — the popup shows your average subject grade on the IB 1–7 scale; percentage-only courses are converted with the CIC key.
- **Selectable core** — TOK, EE, and CAS can each be toggled on or off. The app detects matching core classes on the Alma schedule and reads a letter grade when Alma exposes one.
- **Diploma projection** — TOK/EE bonus matrix, CAS completion, six-subject selection, 3 HL + 3 SL checks, and no-grade-1 / grade-2 limits.
- **IB subject-group recognition** — matches course names against DP Groups 1–6, the MYP eight groups, and the DP core, then maps them to CIC credit areas. Custom keyword rules cover school-specific names.
- **CIC 24-credit planner** — first-run setup with the school's subject requirements, editable required credits, live progress by subject area, and a year-by-year table that sums credits across every stored school year.
- **Year comparison** — stores a snapshot per school year and compares GPA, averages, and IB points. Past Alma years are scraped automatically.
- **Customizable GPA conversion** — standard, conservative, or linear IB-to-4.0 presets.
- **Local-first data tools** — JSON export/import, clear cached grades, and reset course preferences.
- **Accessible, reduced-motion-friendly UI** — keyboard focus states, tab semantics, and responsive layouts.

## The calculation model

### DP (IB Diploma Programme)

CIC publishes this DP key:

| Grade | Percentage |
| --- | --- |
| 7 | 93–100% |
| 6 | 79–92% |
| 5 | 64–78% |
| 4 | 46–63% |
| 3 | 32–45% |
| 2 | 18–31% |
| 1 | 1–17% |
| 0 | 0% |

The extension prioritizes Alma's in-progress grade (for example `5 (68%)`), then falls back to the published key. It also reads the per-category weights so a category breakdown can be shown without changing the official in-progress grade.

The default 4.0 conversion is:

| IB grade | GPA |
| --- | --- |
| 7 | 4.0 |
| 6 | 3.7 |
| 5 | 3.3 |
| 4 | 3.0 |
| 3 | 2.3 |
| 2 | 1.7 |
| 1 | 1.0 |
| 0 | 0.0 |

The IB does **not** publish an official GPA conversion. Schools and universities use different tables, so the conversion is a selectable preset in Settings.

### MYP

MYP criteria are each scored 0–8. The extension sums the four criteria out of 32:

| Total | MYP final grade |
| --- | --- |
| 28–32 | 7 |
| 24–27 | 6 |
| 19–23 | 5 |
| 15–18 | 4 |
| 10–14 | 3 |
| 6–9 | 2 |
| 1–5 | 1 |
| 0 | 0 |

MYP grades use the same 1–7 to 4.0 mapping.

### School level

Percentage grades use standard US letter bands (A+ 97+, A 93, A− 90, B+ 87, B 83, B− 80, C+ 77, C 73, C− 70, D+ 67, D 63, D− 60, F below 60).

### GPA

```
GPA = Σ(course GPA × credits) / Σ(credits)
```

Only included courses with a grade are counted. Courses without grades (advisors, CAS, study blocks) do not drag the GPA to zero. Credit weighting can be turned off in Settings.

The academic track and per-course Programme selection do not change how a grade is read. GPA always follows the course's actual grading scale: an IB 1–7 grade uses the IB conversion (5 → 3.3), MYP uses the MYP final grade, and only a genuine percentage-scale course uses US letter bands. Marking an IB-scale course as School therefore does not turn its 65% into a US letter D.

The popup also shows a **Grade average** on the 1–7 scale. It converts each course percentage with the official CIC bands, then averages those official whole grades (for example 68% → 5, 92% → 6, average 5.50). It is a simple subject average, separate from the credit-weighted GPA, and it does not invent a continuous grade between the official bands.

For transparency, the card also shows a small **percentage estimate** underneath: `72.1% × 7/100 ≈ 5.05 est.` This is a linear decimal estimate, not an official IB grade. The official average remains the large number.

### Graduation credits

The **Credit requirements** panel starts from CIC's 24-credit table:

| Subject area | Credits |
| --- | --- |
| English | 4 |
| Science | 3 |
| Math | 3 |
| Social Studies | 3 |
| Foreign Language | 3 |
| Fine & Performing Arts | 2 |
| PE / Health | 2 (or 3) |
| Electives | 4 (or 3) |
| **Total** | **24** |

Each course has a **Credits** value and a **Credit area**. Both are detected automatically from the Alma course name and its semesters:

- the subject area comes from the course name (English, Science, Math, Social Studies, Foreign Language, Arts, PE/Health, Electives);
- auto credits use the CIC semester rule: `semesters × 0.5` (a full-year S1+S2 course is 1.0 credit, a single-semester course is 0.5).

The planner always renders the full **Grade 9, Grade 10, Grade 11, Grade 12** table and sums the included courses by area across every stored high-school year. A course only contributes to its own year, so a full-year S1+S2 course adds 1.0 credit once. Two-semester courses display the CIC **0.5 / 0.5** split in the grade cell, while the grade total still counts the full 1.0 credit.

Missing years show **Not stored**; a future Grade 12 shows 0 until that year is stored. Run **Years → Compare** on the dashboard to add past Alma years to the cumulative total.

The grade level for each stored year is inferred from the Alma course names (for example `MYP English 10` → Grade 10). Years below Grade 9 are detected and excluded from the 24-credit total, with a note explaining which year was skipped. Advisor, homeroom, and study-block classes are skipped automatically and do not appear in Course rules or the credit planner.

Turn **Auto credits** off in Course rules to override a value, or use **Auto-detect credits** to remap every course from Alma again. Every requirement is editable, and **Reset to CIC table** restores the school default.

### IB subject recognition

Course names are matched against the IB programme’s own subject groups before falling back to CIC subject names:

- **DP Group 1** Studies in Language and Literature
- **DP Group 2** Language Acquisition
- **DP Group 3** Individuals and Societies
- **DP Group 4** Sciences
- **DP Group 5** Mathematics
- **DP Group 6** The Arts
- **DP Core** TOK, EE, CAS
- **MYP** Language and Literature, Language Acquisition, Individuals and Societies, Sciences, Mathematics, Arts, Physical and Health Education, Design, and Projects

Examples:

| Alma course | IB group | CIC credit area |
| --- | --- | --- |
| DP Business Management 11 | DP Group 3 · Individuals and Societies | Social Studies |
| DP English B1 | DP Group 2 · Language Acquisition | English |
| DP Spanish LL 1 | DP Group 1 · Language and Literature | Foreign Language |
| DP Physics 1 | DP Group 4 · Sciences | Science |
| DP Math Analysis & Approaches 1 | DP Group 5 · Mathematics | Math |
| HS Music 11-12 | DP Group 6 · The Arts | Fine & Performing Arts |
| MYP Design 10 | MYP Group 8 · Design | Electives |

The detected group is shown as a badge in Course rules. If a school uses an unusual course name, **Settings → Custom subject rules** lets you add a keyword → credit-area rule; custom rules are checked first. Every course can still be overridden manually with its Credit area dropdown.

### Core selection

TOK, EE, and CAS are optional toggles so certificate candidates can record only the components they actually take. The app looks for matching classes on the Alma schedule:

- a TOK class enables TOK detection;
- an Extended Essay class enables EE detection;
- a CAS class enables CAS detection.

When a TOK or EE class exposes an A–E letter grade, the projection uses it automatically unless a manual grade is selected.

### Full Diploma projection

The projection is the best valid set of six DP subjects plus TOK/EE core points. It checks:

- six subjects counted;
- three HL and three SL courses marked;
- at least 24 total points;
- at least 12 HL points;
- no grade 1;
- no more than two HL grade 2s;
- no more than three grade 2s in total;
- TOK/EE not grade E;
- CAS complete.

The dashboard shows **on track**, **eligible**, **at risk**, or **not eligible**, with the exact reason for every check.

## Installation

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the extension folder.
5. Pin **Alma Gradebook** to the toolbar. Settings opens automatically on first install so you can choose the CIC credit plan.

The extension is preconfigured for `ciccaracas.getalma.com`. To use another Alma school, update `ALMA_ORIGIN` in `background.js` and the `host_permissions` / `content_scripts` matches in `manifest.json`.

## Usage

1. On first run, open **Settings** and choose **Use CIC defaults** or enter your own graduation credit requirements.
2. Open the dashboard and click **Log in to Alma** (or save credentials in Settings first).
3. Click **Sync grades**. The extension opens Alma, reads the schedule and each class page, then stores only the grade data.
4. Use **Classes** to include/exclude courses, adjust programme (including **IB Certificate**), HL/SL, credits, credit area, or a 1–7 override. Subject areas and semester credits are detected from each Alma course automatically.
5. Use **IB** to toggle TOK/EE/CAS, set their grades, and choose the six subjects that count toward the diploma.
6. Use **Years** and **Compare** to store the current year and collect past Alma years.
7. Open **Settings** for the academic track, GPA preset, target GPA, credentials, credit plan, and data export.

### Keyboard and accessibility

- Tabs are real `role="tab"` buttons with `aria-selected`.
- Toggles have accessible labels.
- `prefers-reduced-motion` disables non-essential animation.
- The popup and options page have visible focus rings.

## Privacy

- Credentials are stored in `chrome.storage.local`.
- Grades and settings are stored locally and are never uploaded.
- The only network requests are to `ciccaracas.getalma.com` while logging in or syncing.
- Export/import is explicit; no automatic backups leave the device.
- The extension does not use analytics, remote fonts, or third-party scripts.

## Project structure

```
manifest.json            Chrome MV3 manifest
background.js            Service worker: login, scraping, storage, messages
content.js               Alma page extraction (grades, categories, years, keys)
shared/model.js          Pure calculation engine used by every page
popup.html / popup.css   Dashboard UI
popup.js                 Dashboard rendering and interactions
options.html / options.css  Settings UI
options.js               Settings rendering and data tools
tests/model.test.js      Node tests for the calculation engine
assets/icons/            Toolbar icons (SVG source + PNG sizes)
```

## Development

The extension has no build step.

```bash
node --test tests/model.test.js
```

To preview the UI without loading the extension, open `popup.html` or `options.html` directly in a browser. Both pages detect the missing extension runtime and render a demo dataset.

To load the extension in Chromium for an end-to-end check:

```bash
chrome --load-extension="C:\path\to\Grades extension"
```

(The `--load-extension` switch is restricted in some branded Chrome builds; use Chrome for Testing or Chromium if needed.)

## License

MIT
