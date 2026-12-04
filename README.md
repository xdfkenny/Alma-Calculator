<div align="center">

<img src="assets/branding/banner.png" alt="Alma Gradebook — your IB grades, finally in focus" width="100%" />

<br />

**A local-first Alma dashboard for IB Diploma, IB Certificate, MYP, and CIC graduation credits.**

<p>
  <a href="https://developer.chrome.com/docs/extensions/develop/migrate"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/chrome-mv3.svg?raw=true" alt="Chrome MV3" /></a>
  <a href="manifest.json"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/version.svg?raw=true" alt="Version 2.0.0" /></a>
  <a href="tests/model.test.js"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/tests.svg?raw=true" alt="33 tests passing" /></a>
  <a href="LICENSE"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/license.svg?raw=true" alt="MIT license" /></a>
</p>

<p>
  <a href="#privacy"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/privacy.svg?raw=true" alt="Local-first privacy" /></a>
  <a href="https://github.com/xdfkenny/Alma-Calculator/stargazers"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/github-stars.svg?raw=true" alt="GitHub stars" /></a>
  <a href="https://github.com/xdfkenny/Alma-Calculator/issues"><img src="https://github.com/xdfkenny/Alma-Calculator/blob/main/assets/badges/github-issues.svg?raw=true" alt="GitHub issues" /></a>
</p>

[Overview](#overview) · [Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [How the math works](#how-the-math-works) · [Development](#development) · [Privacy](#privacy)

</div>

---

## Overview

Alma Gradebook is a Chrome extension built for students at **Colegio Internacional de Caracas (CIC)**. It reads the classes and mastery grades already visible in Alma and turns them into a focused academic dashboard:

- your current **GPA** and **average percentage**
- your **official 1–7 grade average**, plus a clearly labelled decimal estimate
- **IB Diploma points**, core points, and diploma eligibility checks
- **IB Certificate** and **School / MYP** projections
- cumulative **CIC graduation credits** across Grade 9–12
- school-year GPA history and class-level grade breakdowns

The extension is intentionally small and local-first. There is no backend, no analytics, no remote database, and no third-party grade service.

> **Screenshots use anonymized demo data.** No student records are stored in this repository.

---

## Features

| Area | What it does |
| --- | --- |
| **Grade sync** | Opens Alma, reads the schedule and each class page, and stores mastery grades, category weights, percentages, terms, and criteria. |
| **IB Full Diploma** | Projects subject points, core points, HL/SL shape, and the 24-point award conditions. |
| **IB Certificate** | Supports certificate courses and per-course totals without diploma checks. |
| **School / MYP** | Handles MYP criteria, final MYP grades, and genuine percentage-scale courses. |
| **GPA engine** | Credit-weighted GPA using the course’s actual grading scale, with include/exclude, credits, and 1–7 overrides. |
| **1–7 grade average** | Averages Alma’s official whole grades and shows a labelled percentage-based decimal estimate. |
| **IB subject recognition** | Detects DP Groups 1–6, MYP’s eight groups, and the DP core from Alma course names; custom keyword rules are supported. |
| **CIC credit planner** | Cumulative Grade 9–12 table with the CIC 24-credit plan, `0.5 / 0.5` semester splits, and editable requirements. |
| **Year comparison** | Stores a snapshot per school year and compares GPA, averages, and IB points. |
| **Customisation** | Course programme, HL/SL, credits, credit area, override grade, exclusions, GPA preset, and target GPA. |
| **Data tools** | JSON export/import, clear cached grades, and reset class preferences. |
| **Privacy** | Credentials and grades stay in `chrome.storage.local`; nothing is uploaded. |

### Built-in shortcuts

- **Advisor, homeroom, and study-block classes are skipped automatically.** They do not appear in Course rules, GPA, or the credit planner.
- **CAS remains visible** as an IB core component and is marked non-credit.
- **TOK / EE / CAS toggles** let certificate candidates record only the core components they actually take.

---

## Screenshots

<div align="center">

<table>
<tr>
<td width="50%"><img src="assets/screenshots/popup-overview.png" alt="Alma Gradebook overview" width="100%" /></td>
<td width="50%"><img src="assets/screenshots/popup-ib.png" alt="IB Diploma breakdown" width="100%" /></td>
</tr>
<tr>
<td><b>Overview</b> — GPA, IB points, official 1–7 average, and credits.</td>
<td><b>IB breakdown</b> — core toggles, subject points, and diploma checks.</td>
</tr>
<tr>
<td width="50%"><img src="assets/screenshots/popup-classes.png" alt="Course rules and grade breakdown" width="100%" /></td>
<td width="50%"><img src="assets/screenshots/popup-years.png" alt="School-year comparison" width="100%" /></td>
</tr>
<tr>
<td><b>Classes</b> — subject groups, auto credits, category breakdowns.</td>
<td><b>Years</b> — GPA history across stored school years.</td>
</tr>
</table>

<br />

<img src="assets/screenshots/options-credit.png" alt="CIC 24-credit planner by grade" width="100%" />

**CIC credit planner** — Grade 9–12 columns, semester splits, cumulative total, and editable requirements.

</div>

---

## Quick start

### 1. Load the extension

```bash
git clone https://github.com/xdfkenny/Alma-Calculator.git
cd Alma-Calculator
```

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the repository folder.
5. Pin **Alma Gradebook** to the toolbar.

### 2. First run

Settings opens automatically after installation. Choose one of these:

- **Use CIC defaults** — the 24-credit table from CIC.
- **Customise** — edit the required credits for each subject area.

### 3. Connect Alma

1. Open **Settings → Alma credentials**.
2. Save your username and password.
3. Return to the dashboard and click **Sync grades**.
4. Use **Years → Compare** once to add past Alma years to the cumulative credit table.

> The extension is preconfigured for `ciccaracas.getalma.com`. To use another Alma school, update `ALMA_ORIGIN` in `background.js` and the host permissions/content-script matches in `manifest.json`.

---

## How the math works

### Official CIC DP grading key

The extension uses CIC’s published bands, not a made-up `score / 7` ratio:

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

### GPA

```
GPA = Σ(course GPA × credits) / Σ(credits)
```

Only included courses with a grade count. Courses without grades do not pull the GPA to zero. The default 4.0 conversion is:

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

GPA is independent of the academic track. A course’s **actual grading scale** decides how it is read: IB 1–7, MYP, or a genuine percentage scale. Marking an IB-scale course as School does not reinterpret 65% as a US letter D.

### Grade average

The popup shows two related values:

- **Grade average** — average of Alma’s official whole 1–7 grades. Example: 68% → 5, 92% → 6, average **5.50**.
- **Decimal estimate** — the average percentage converted linearly to 1–7, shown as `72.1% × 7/100 ≈ 5.05 est.` This is an estimate, not an official IB grade.

### MYP

MYP criteria are scored 0–8 and summed out of 32:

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

### School percentage courses

Only a course whose actual scale is percentage uses standard US letter bands. This prevents an IB 5 (65–78%) from being treated as a US “D”.

---

## IB subject recognition

Course names are matched against the IB curriculum groups before falling back to CIC subject names.

| Alma course | Detected IB group | CIC credit area |
| --- | --- | --- |
| DP Business Management 11 | DP Group 3 · Individuals and Societies | Social Studies |
| DP English B1 | DP Group 2 · Language Acquisition | English |
| DP Spanish LL 1 | DP Group 1 · Language and Literature | Foreign Language |
| DP Physics 1 | DP Group 4 · Sciences | Science |
| DP Math Analysis & Approaches 1 | DP Group 5 · Mathematics | Math |
| HS Music 11-12 | DP Group 6 · The Arts | Fine & Performing Arts |
| MYP Design 10 | MYP Group 8 · Design | Electives |
| DP Theory of Knowledge | DP Core | No credit |
| DP CAS 11th Grade | DP Core | No credit |

If a school uses a name the built-in rules do not recognise, **Settings → Custom subject rules** lets you add a keyword → credit-area rule. Custom rules are checked first. Every course can also be overridden manually with its Credit area dropdown.

---

## CIC graduation credits

The planner always renders **Grade 9, Grade 10, Grade 11, and Grade 12** and sums credits across every stored high-school year.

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

- A full-year `S1, S2` course contributes **1.0 credit**.
- A single-semester course contributes **0.5 credit**.
- Grade 12 shows 0 until that year is stored.
- Years below Grade 9 are excluded from the high-school total.
- Advisor, homeroom, and study-block classes are skipped.

---

## Privacy

- Credentials and grades are stored in `chrome.storage.local`.
- The only network requests go to `ciccaracas.getalma.com` during login and sync.
- There is no analytics, telemetry, remote font, or third-party script.
- Export/import is explicit. Export files are created locally in your browser.
- The extension never stores credentials in the repository or in the exported JSON.

---

## Development

The extension is plain HTML, CSS, and JavaScript with no build step.

```bash
npm test          # 33 model tests
npm run badges    # regenerate the README badges (also runs the tests)
node --test tests/model.test.js
```

The shared calculation engine lives in [`shared/model.js`](shared/model.js) and is used by the service worker, popup, and options page. The Node test suite covers DP boundaries, MYP conversion, GPA weighting, certificate courses, core toggles, credit plans, year comparison, skipping rules, and track invariance.

README badges are real shields.io-style SVGs generated locally with the official [`badge-maker`](https://www.npmjs.com/package/badge-maker) library. The [Refresh badges](.github/workflows/badges.yml) workflow reruns the tests, refreshes the version/stars/issues counts, and commits the SVGs on every push to `main`, daily, or on demand — so the badges never depend on `img.shields.io` being reachable.

### Project structure

```text
manifest.json              Chrome MV3 manifest
background.js              Service worker: login, scraping, storage, messages
content.js                 Alma page extraction
shared/model.js            Pure calculation and subject-recognition engine
popup.html / popup.css     Dashboard UI
popup.js                   Dashboard rendering and interactions
options.html / options.css Settings UI
options.js                 Settings, credit planner, custom rules, data tools
tests/model.test.js        Node test suite
scripts/update-badges.mjs  Local shields.io badge generator
.github/workflows/         CI badge refresh workflow
assets/badges/             Generated badge SVGs used in this README
assets/branding/           README banner source and rendered PNG
assets/screenshots/        Demo screenshots used in this README
assets/icons/              Extension icons
```

### Verified against Alma

The sync flow was tested against a real Alma account:

- schedule and class-page discovery
- DP percentage and 1–7 grades
- category weights and breakdowns
- MYP criteria and historical years
- CAS core detection
- semester terms (`S1, S2`)
- four-year comparison

---

## Disclaimer

Alma Gradebook is an independent student project. It is **not affiliated with Alma, Colegio Internacional de Caracas, or the International Baccalaureate Organization**.

The IB does not publish an official GPA conversion. GPA presets and the percentage estimate are planning tools, not official results. Always verify high-stakes decisions against your school’s report card and IB coordinator.

## License

[MIT](LICENSE)
