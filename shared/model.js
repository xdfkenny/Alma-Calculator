/**
 * Alma Gradebook model.
 *
 * Pure calculation and normalization layer shared by the background service
 * worker, the popup, the options page, and the content script. Keeping the
 * academic rules in one place means the dashboard, the options page, and the
 * year comparison can never disagree about a grade.
 */
(function initAlmaModel(root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  root.AlmaModel = model;
})(typeof globalThis !== "undefined" ? globalThis : this, function buildAlmaModel() {
  "use strict";

  const VERSION = 2;

  const TRACK = Object.freeze({
    DIPLOMA: "diploma",
    CERTIFICATE: "certificate",
    SCHOOL: "school"
  });

  const TRACK_LABELS = Object.freeze({
    [TRACK.DIPLOMA]: "IB Full Diploma",
    [TRACK.CERTIFICATE]: "IB Course Certificate",
    [TRACK.SCHOOL]: "School / MYP"
  });

  const PROGRAM = Object.freeze({
    DP: "dp",
    CERTIFICATE: "certificate",
    MYP: "myp",
    SCHOOL: "school"
  });

  const PROGRAM_LABELS = Object.freeze({
    [PROGRAM.DP]: "IB DP",
    [PROGRAM.CERTIFICATE]: "IB Certificate",
    [PROGRAM.MYP]: "MYP",
    [PROGRAM.SCHOOL]: "School"
  });

  const CORE_ROLES = Object.freeze({
    TOK: "tok",
    EE: "ee",
    CAS: "cas"
  });

  const CREDIT_AREAS = Object.freeze([
    { key: "english", label: "English", required: 4, perSemester: 0.5 },
    { key: "science", label: "Science", required: 3, perSemester: 0.5 },
    { key: "math", label: "Math", required: 3, perSemester: 0.5 },
    { key: "socialStudies", label: "Social Studies", required: 3, perSemester: 0.5 },
    { key: "foreignLanguage", label: "Foreign Language", required: 3, perSemester: 0.5 },
    { key: "arts", label: "Fine & Performing Arts", required: 2, perSemester: 0.5 },
    { key: "peHealth", label: "PE / Health", required: 2, perSemester: 0.5 },
    { key: "electives", label: "Electives", required: 4, perSemester: 0.5 }
  ]);

  const CIC_CREDIT_PLAN = Object.freeze({
    preset: "cic",
    requirements: Object.freeze({
      english: 4,
      science: 3,
      math: 3,
      socialStudies: 3,
      foreignLanguage: 3,
      arts: 2,
      peHealth: 2,
      electives: 4
    })
  });

  // The IB subject groups used by the automatic course recogniser. These
  // names follow the DP six groups, the MYP eight groups, and the DP core.
  const IB_GROUP_REFERENCE = Object.freeze([
    { programme: "DP", group: 1, label: "Studies in Language and Literature", examples: "English A, Spanish A, Literature, Language and Literature" },
    { programme: "DP", group: 2, label: "Language Acquisition", examples: "English B, Spanish B, French ab initio, Latin, Classical Greek" },
    { programme: "DP", group: 3, label: "Individuals and Societies", examples: "Business Management, Economics, History, Geography, Psychology, Global Politics" },
    { programme: "DP", group: 4, label: "Sciences", examples: "Biology, Chemistry, Physics, Computer Science, Design Technology, ESS" },
    { programme: "DP", group: 5, label: "Mathematics", examples: "Analysis and Approaches, Applications and Interpretation" },
    { programme: "DP", group: 6, label: "The Arts", examples: "Visual Arts, Music, Theatre, Film, Dance" },
    { programme: "DP", group: 0, label: "Core", examples: "Theory of Knowledge, Extended Essay, CAS" },
    { programme: "MYP", group: 1, label: "Language and Literature", examples: "English, Spanish, Literature" },
    { programme: "MYP", group: 2, label: "Language Acquisition", examples: "Spanish, French, Mandarin" },
    { programme: "MYP", group: 3, label: "Individuals and Societies", examples: "Humanities, History, Geography, Social Studies" },
    { programme: "MYP", group: 4, label: "Sciences", examples: "Science, Biology, Chemistry, Physics" },
    { programme: "MYP", group: 5, label: "Mathematics", examples: "Math, Mathematics" },
    { programme: "MYP", group: 6, label: "Arts", examples: "Art, Music, Drama, Visual Arts" },
    { programme: "MYP", group: 7, label: "Physical and Health Education", examples: "PE, Health, Physical Education" },
    { programme: "MYP", group: 8, label: "Design", examples: "Design, Design Technology" },
    { programme: "MYP", group: 0, label: "Projects", examples: "Personal Project, Community Project" }
  ]);

  const LANGUAGE_PATTERNS = Object.freeze([
    { key: "english", label: "English", re: /\benglish\b|\beng\b|\beap\b/ },
    { key: "spanish", label: "Spanish", re: /\bspanish\b|\bespanol\b/ },
    { key: "french", label: "French", re: /\bfrench\b|\bfrancais\b/ },
    { key: "mandarin", label: "Mandarin", re: /\bmandarin\b|\bchinese\b/ },
    { key: "japanese", label: "Japanese", re: /\bjapanese\b/ },
    { key: "german", label: "German", re: /\bgerman\b/ },
    { key: "italian", label: "Italian", re: /\bitalian\b/ },
    { key: "latin", label: "Latin", re: /\blatin\b/ },
    { key: "greek", label: "Greek", re: /\bgreek\b/ }
  ]);

  const SUBJECT_RULES = Object.freeze([
    {
      key: "dp-tok",
      programme: "DP",
      group: 0,
      groupLabel: "Core · Theory of Knowledge",
      groupShort: "DP Core",
      area: "none",
      coreRole: "tok",
      confidence: "high",
      patterns: [/\btheory of knowledge\b/, /\btok\b/]
    },
    {
      key: "dp-ee",
      programme: "DP",
      group: 0,
      groupLabel: "Core · Extended Essay",
      groupShort: "DP Core",
      area: "none",
      coreRole: "ee",
      confidence: "high",
      patterns: [/\bextended essay\b/, /\bee\b/]
    },
    {
      key: "dp-cas",
      programme: "DP",
      group: 0,
      groupLabel: "Core · CAS",
      groupShort: "DP Core",
      area: "none",
      coreRole: "cas",
      confidence: "high",
      patterns: [/\bcreativity\s*,?\s*activity\s*,?\s*service\b/, /\bcas\b/]
    },
    {
      key: "dp-g1",
      programme: "DP",
      group: 1,
      groupLabel: "Studies in Language and Literature",
      groupShort: "DP G1",
      area: "languageA",
      confidence: "high",
      patterns: [
        /\blanguage and literature\b/,
        /\bliterature and performance\b/,
        /\bstudies in language and literature\b/,
        /\blanguage a\d*\b/,
        /\bliterature\b/,
        /\bll\b/
      ]
    },
    {
      key: "dp-g2",
      programme: "DP",
      group: 2,
      groupLabel: "Language Acquisition",
      groupShort: "DP G2",
      area: "languageB",
      confidence: "high",
      patterns: [
        /\blanguage b\d*\b/,
        /\benglish b\d*\b/,
        /\bspanish b\d*\b/,
        /\bfrench b\d*\b/,
        /\bmandarin b\d*\b/,
        /\bchinese b\d*\b/,
        /\bab initio\b/,
        /\blanguage acquisition\b/,
        /\bclassical languages?\b/,
        /\blatin\b/,
        /\bclassical greek\b/
      ]
    },
    {
      key: "dp-g3",
      programme: "DP",
      group: 3,
      groupLabel: "Individuals and Societies",
      groupShort: "DP G3",
      area: "socialStudies",
      confidence: "high",
      patterns: [
        /\bbusiness management\b/,
        /\beconomics?\b/,
        /\bgeography\b/,
        /\bhistory\b/,
        /\bglobal politics\b/,
        /\bpsychology\b/,
        /\bsocial and cultural anthropology\b/,
        /\banthropology\b/,
        /\bphilosophy\b/,
        /\bworld religions\b/,
        /\bdigital society\b/,
        /\binformation technology in a global society\b/,
        /\bitgs\b/
      ]
    },
    {
      key: "dp-g4-sports",
      programme: "DP",
      group: 4,
      groupLabel: "Sciences · Sports, Exercise and Health",
      groupShort: "DP G4",
      area: "peHealth",
      confidence: "high",
      patterns: [/sports?,?\s*exercise\s*(?:and|&)?\s*health\s*science/, /sports?\s*science/]
    },
    {
      key: "dp-g4",
      programme: "DP",
      group: 4,
      groupLabel: "Sciences",
      groupShort: "DP G4",
      area: "science",
      confidence: "high",
      patterns: [
        /\bbiology\b/,
        /\bchemistry\b/,
        /\bphysics\b/,
        /\bcomputer science\b/,
        /\bdesign technology\b/,
        /\benvironmental systems and societies\b/,
        /\bnature of science\b/
      ]
    },
    {
      key: "dp-g5",
      programme: "DP",
      group: 5,
      groupLabel: "Mathematics",
      groupShort: "DP G5",
      area: "math",
      confidence: "high",
      patterns: [
        /\bmathematics\b/,
        /\bmath\b/,
        /\banalysis and approaches\b/,
        /\bapplications and interpretation\b/,
        /\bmathematical studies\b/,
        /\bfurther mathematics\b/
      ]
    },
    {
      key: "dp-g6",
      programme: "DP",
      group: 6,
      groupLabel: "The Arts",
      groupShort: "DP G6",
      area: "arts",
      confidence: "high",
      patterns: [
        /\bvisual arts?\b/,
        /\bmusic\b/,
        /\btheatre\b/,
        /\btheater\b/,
        /\bfilm\b/,
        /\bdance\b/
      ]
    },
    {
      key: "myp-g1",
      programme: "MYP",
      group: 1,
      groupLabel: "Language and Literature",
      groupShort: "MYP L&L",
      area: "languageA",
      confidence: "high",
      patterns: [/\blanguage and literature\b/, /\bliterature\b/]
    },
    {
      key: "myp-g2",
      programme: "MYP",
      group: 2,
      groupLabel: "Language Acquisition",
      groupShort: "MYP Lang",
      area: "languageB",
      confidence: "high",
      patterns: [/\blanguage acquisition\b/, /\blanguage b\b/, /\bab initio\b/]
    },
    {
      key: "myp-g3",
      programme: "MYP",
      group: 3,
      groupLabel: "Individuals and Societies",
      groupShort: "MYP I&S",
      area: "socialStudies",
      confidence: "high",
      patterns: [/individuals and societies/, /\bhumanities\b/, /\bhistory\b/, /\bgeography\b/, /social studies/]
    },
    {
      key: "myp-g4",
      programme: "MYP",
      group: 4,
      groupLabel: "Sciences",
      groupShort: "MYP Sci",
      area: "science",
      confidence: "high",
      patterns: [/\bsciences?\b/, /\bbiology\b/, /\bchemistry\b/, /\bphysics\b/]
    },
    {
      key: "myp-g5",
      programme: "MYP",
      group: 5,
      groupLabel: "Mathematics",
      groupShort: "MYP Math",
      area: "math",
      confidence: "high",
      patterns: [/\bmathematics\b/, /\bmath\b/]
    },
    {
      key: "myp-g6",
      programme: "MYP",
      group: 6,
      groupLabel: "Arts",
      groupShort: "MYP Arts",
      area: "arts",
      confidence: "high",
      patterns: [/\barts?\b/, /\bvisual arts?\b/, /\bmusic\b/, /\btheatre\b/, /\btheater\b/, /\bdrama\b/]
    },
    {
      key: "myp-g7",
      programme: "MYP",
      group: 7,
      groupLabel: "Physical and Health Education",
      groupShort: "MYP PE",
      area: "peHealth",
      confidence: "high",
      patterns: [/physical and health education/, /physical education/, /\bpe\b/, /health education/]
    },
    {
      key: "myp-g8",
      programme: "MYP",
      group: 8,
      groupLabel: "Design",
      groupShort: "MYP Design",
      area: "electives",
      confidence: "high",
      patterns: [/\bdesign\b/, /design technology/]
    },
    {
      key: "myp-project",
      programme: "MYP",
      group: 0,
      groupLabel: "MYP Projects",
      groupShort: "MYP Project",
      area: "none",
      confidence: "high",
      patterns: [/personal project/, /community project/, /service as action/]
    },
    {
      key: "school-english",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · English",
      groupShort: "English",
      area: "english",
      confidence: "medium",
      patterns: [/\benglish\b/, /\beng\b/, /\beap\b/]
    },
    {
      key: "school-language",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · Foreign Language",
      groupShort: "Language",
      area: "foreignLanguage",
      confidence: "medium",
      patterns: [/\bspanish\b/, /\bespanol\b/, /\bfrench\b/, /\bmandarin\b/, /\bchinese\b/, /\bjapanese\b/, /\bgerman\b/, /\bitalian\b/, /\blatin\b/]
    },
    {
      key: "school-math",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · Mathematics",
      groupShort: "Math",
      area: "math",
      confidence: "medium",
      patterns: [/\bmath/, /\balgebra\b/, /\bcalculus\b/, /\bgeometry\b/, /\bstatistics\b/]
    },
    {
      key: "school-science",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · Science",
      groupShort: "Science",
      area: "science",
      confidence: "medium",
      patterns: [/\bsciences?\b/, /\bbiology\b/, /\bchemistry\b/, /\bphysics\b/, /environmental/]
    },
    {
      key: "school-social",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · Social Studies",
      groupShort: "Social",
      area: "socialStudies",
      confidence: "medium",
      patterns: [/\bhumanities\b/, /social studies/, /\bhistory\b/, /\bgeography\b/, /\bbusiness\b/, /\beconomics?\b/, /\bpsychology\b/, /\bphilosophy\b/]
    },
    {
      key: "school-arts",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · Fine & Performing Arts",
      groupShort: "Arts",
      area: "arts",
      confidence: "medium",
      patterns: [/\barts?\b/, /\bmusic\b/, /\btheatre\b/, /\btheater\b/, /\bdrama\b/, /\bband\b/, /\bchoir\b/, /\borchestra\b/]
    },
    {
      key: "school-pe",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · PE/Health",
      groupShort: "PE",
      area: "peHealth",
      confidence: "medium",
      patterns: [/physical education/, /\bpe\b/, /health education/, /\bsports?\b/]
    },
    {
      key: "school-elective",
      programme: "SCHOOL",
      group: 0,
      groupLabel: "School · Elective",
      groupShort: "Elective",
      area: "electives",
      confidence: "medium",
      patterns: [/\byearbook\b/, /\bjournalism\b/, /\bdebate\b/, /\brobotics\b/, /\bcoding\b/, /\bcomputer\b/, /\bdesign\b/]
    },
    {
      key: "non-credit",
      programme: "ANY",
      group: 0,
      groupLabel: "Non-credit",
      groupShort: "Non-credit",
      area: "none",
      confidence: "high",
      patterns: [
        /advisor/,
        /\badvisory\b/,
        /\bhomeroom\b/,
        /study block/,
        /independent study/,
        /service as action/,
        /service as activity/,
        /\btheory of knowledge\b/,
        /\btok\b/,
        /\bextended essay\b/,
        /\bcreativity\s*,?\s*activity\s*,?\s*service\b/,
        /\bcas\b/
      ]
    }
  ]);

  const SCALE = Object.freeze({
    IB7: "ib7",
    MYP8: "myp8",
    PERCENT: "percent"
  });

  const LEVELS = Object.freeze(["HL", "SL"]);

  // CIC's published DP grading key (1-7).
  const DP_BOUNDARIES = Object.freeze([
    { min: 93, grade: 7 },
    { min: 79, grade: 6 },
    { min: 64, grade: 5 },
    { min: 46, grade: 4 },
    { min: 32, grade: 3 },
    { min: 18, grade: 2 },
    { min: 1, grade: 1 },
    { min: 0, grade: 0 }
  ]);

  // MYP final grade from the sum of four criteria (each 0-8).
  const MYP_BOUNDARIES = Object.freeze([
    { min: 28, grade: 7 },
    { min: 24, grade: 6 },
    { min: 19, grade: 5 },
    { min: 15, grade: 4 },
    { min: 10, grade: 3 },
    { min: 6, grade: 2 },
    { min: 1, grade: 1 },
    { min: 0, grade: 0 }
  ]);

  const GPA_PRESETS = Object.freeze({
    "ib-standard": {
      label: "IB standard (7 = 4.0)",
      points: Object.freeze([0, 1.0, 1.7, 2.3, 3.0, 3.3, 3.7, 4.0])
    },
    "ib-conservative": {
      label: "IB conservative (7 = 4.0)",
      points: Object.freeze([0, 0.7, 1.3, 2.0, 2.7, 3.0, 3.5, 4.0])
    },
    "ib-linear": {
      label: "IB linear (grade ÷ 7 × 4.0)",
      points: Object.freeze([0, 4 / 7, 8 / 7, 12 / 7, 16 / 7, 20 / 7, 24 / 7, 4.0])
    }
  });

  const LETTER_BANDS = Object.freeze([
    { min: 97, letter: "A+", points: 4.0 },
    { min: 93, letter: "A", points: 4.0 },
    { min: 90, letter: "A-", points: 3.7 },
    { min: 87, letter: "B+", points: 3.3 },
    { min: 83, letter: "B", points: 3.0 },
    { min: 80, letter: "B-", points: 2.7 },
    { min: 77, letter: "C+", points: 2.3 },
    { min: 73, letter: "C", points: 2.0 },
    { min: 70, letter: "C-", points: 1.7 },
    { min: 67, letter: "D+", points: 1.3 },
    { min: 63, letter: "D", points: 1.0 },
    { min: 60, letter: "D-", points: 0.7 },
    { min: 0, letter: "F", points: 0.0 }
  ]);

  const CORE_MATRIX = Object.freeze({
    A: { A: 3, B: 3, C: 2, D: 1, E: 0 },
    B: { A: 3, B: 2, C: 2, D: 1, E: 0 },
    C: { A: 2, B: 2, C: 1, D: 0, E: 0 },
    D: { A: 1, B: 1, C: 0, D: 0, E: 0 },
    E: { A: 0, B: 0, C: 0, D: 0, E: 0 }
  });

  const DEFAULT_SETTINGS = Object.freeze({
    version: VERSION,
    track: TRACK.DIPLOMA,
    gpaPreset: "ib-standard",
    targetGpa: null,
    weightCredits: true,
    compact: false,
    lastTab: "overview",
    subjectAliases: Object.freeze([]),
    core: Object.freeze({
      tok: "",
      ee: "",
      cas: null,
      tokEnabled: true,
      eeEnabled: true,
      casEnabled: true
    }),
    creditPlan: Object.freeze({
      initialized: false,
      preset: "cic",
      requirements: CIC_CREDIT_PLAN.requirements
    })
  });

  const DEFAULT_STATE = Object.freeze({
    classes: [],
    activeYear: null,
    yearSnapshots: {},
    yearOrder: [],
    classSettings: {},
    settings: DEFAULT_SETTINGS,
    creditSummary: null,
    skippedCount: 0,
    lastSync: null,
    status: "idle",
    error: "",
    loginRequired: false
  });

  /* ------------------------------------------------------------------ */
  /* Numbers and formatting                                             */
  /* ------------------------------------------------------------------ */

  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function toNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    const match = String(value).replace(",", ".").match(/-?\d+(?:\.\d+)?/);
    if (!match) return null;
    const numeric = Number(match[0]);
    return Number.isFinite(numeric) ? numeric : null;
  }

  function toPercent(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") {
      return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
    }
    const match = String(value).match(/(-?\d+(?:[.,]\d+)?)\s*%/);
    const numeric = match ? toNumber(match[1]) : toNumber(value);
    return numeric !== null && numeric >= 0 && numeric <= 100 ? numeric : null;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value, digits = 0) {
    if (!isFiniteNumber(value)) return null;
    const factor = 10 ** digits;
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function average(values) {
    const numeric = (values || []).filter(isFiniteNumber);
    if (!numeric.length) return null;
    return numeric.reduce((sum, value) => sum + value, 0) / numeric.length;
  }

  function weightedAverage(entries) {
    const valid = (entries || []).filter((entry) => entry && isFiniteNumber(entry.value));
    if (!valid.length) return null;
    const totalWeight = valid.reduce((sum, entry) => {
      const weight = isFiniteNumber(entry.weight) && entry.weight > 0 ? entry.weight : 1;
      return sum + weight;
    }, 0);
    if (totalWeight <= 0) return null;
    return valid.reduce((sum, entry) => {
      const weight = isFiniteNumber(entry.weight) && entry.weight > 0 ? entry.weight : 1;
      return sum + entry.value * weight;
    }, 0) / totalWeight;
  }

  function sum(values) {
    return (values || []).filter(isFiniteNumber).reduce((total, value) => total + value, 0);
  }

  function formatNumber(value, digits = 2, fallback = "—") {
    return isFiniteNumber(value) ? value.toFixed(digits) : fallback;
  }

  function formatPercent(value, digits = 0, fallback = "—") {
    return isFiniteNumber(value) ? `${value.toFixed(digits)}%` : fallback;
  }

  function formatDelta(value, digits = 2, suffix = "") {
    if (!isFiniteNumber(value)) return "—";
    const sign = value > 0 ? "+" : value < 0 ? "−" : "±";
    return `${sign}${Math.abs(value).toFixed(digits)}${suffix}`;
  }

  function formatRelativeTime(dateString) {
    const timestamp = new Date(dateString).getTime();
    if (!Number.isFinite(timestamp)) return "recently";
    const diffMs = Date.now() - timestamp;
    const minutes = Math.max(0, Math.round(diffMs / 60000));
    if (minutes < 1) return "just now";
    if (minutes === 1) return "1 min ago";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours === 1) return "1 hr ago";
    if (hours < 24) return `${hours} hrs ago`;
    const days = Math.round(hours / 24);
    if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    }).format(new Date(dateString));
  }

  function slugify(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  /* ------------------------------------------------------------------ */
  /* Grade boundaries                                                   */
  /* ------------------------------------------------------------------ */

  function normalizeGradeKey(raw) {
    if (!raw || typeof raw !== "object") return null;
    const scale = raw.scale === SCALE.MYP8 || raw.scale === SCALE.IB7
      ? raw.scale
      : /myp/i.test(String(raw.name || raw.title || ""))
        ? SCALE.MYP8
        : SCALE.IB7;
    const boundaries = Array.isArray(raw.boundaries)
      ? raw.boundaries
        .map((entry) => ({
          grade: toNumber(entry?.grade),
          min: toNumber(entry?.min),
          max: toNumber(entry?.max)
        }))
        .filter((entry) => isFiniteNumber(entry.grade) && isFiniteNumber(entry.min))
        .sort((a, b) => b.min - a.min)
      : [];
    return {
      name: String(raw.name || raw.title || "").trim(),
      scale,
      boundaries: boundaries.length ? boundaries : scale === SCALE.MYP8 ? MYP_BOUNDARIES : DP_BOUNDARIES
    };
  }

  function gradeFromPercent(percent, boundaries = DP_BOUNDARIES) {
    if (!isFiniteNumber(percent)) return null;
    const sorted = [...boundaries].sort((a, b) => b.min - a.min);
    for (const boundary of sorted) {
      if (percent >= boundary.min) return boundary.grade;
    }
    return 0;
  }



  function mypGradeFromTotal(total) {
    if (!isFiniteNumber(total)) return null;
    for (const boundary of MYP_BOUNDARIES) {
      if (total >= boundary.min) return boundary.grade;
    }
    return 0;
  }

  function letterForPercent(percent) {
    if (!isFiniteNumber(percent)) return null;
    for (const band of LETTER_BANDS) {
      if (percent >= band.min) return band;
    }
    return LETTER_BANDS[LETTER_BANDS.length - 1];
  }

  function corePoints(tok, ee) {
    const tokGrade = String(tok || "").toUpperCase();
    const eeGrade = String(ee || "").toUpperCase();
    if (!CORE_MATRIX[tokGrade] || !(eeGrade in CORE_MATRIX[tokGrade])) {
      return { points: 0, pending: true, hasE: tokGrade === "E" || eeGrade === "E" };
    }
    return {
      points: CORE_MATRIX[tokGrade][eeGrade],
      pending: false,
      hasE: tokGrade === "E" || eeGrade === "E"
    };
  }

  /* ------------------------------------------------------------------ */
  /* Class normalization                                                */
  /* ------------------------------------------------------------------ */

  function splitCategoryLabel(rawName) {
    const clean = String(rawName || "").replace(/\s+/g, " ").trim();
    if (!clean) return { letter: null, name: "" };
    const punctuated = clean.match(/^([A-D])\s*[:\-–.]\s*(.+)$/i);
    if (punctuated) return { letter: punctuated[1].toUpperCase(), name: punctuated[2].trim() };
    const spaced = clean.match(/^([A-D])\s+([A-Za-zÁÉÍÓÚÑ][\w\s/&'’().:-]{1,})$/);
    if (spaced) return { letter: spaced[1].toUpperCase(), name: spaced[2].trim() };
    if (/^[A-D]$/i.test(clean)) return { letter: clean.toUpperCase(), name: clean.toUpperCase() };
    return { letter: null, name: clean };
  }

  function normalizeCategories(rawCategories) {
    if (!Array.isArray(rawCategories)) return [];
    const seen = new Set();
    return rawCategories
      .map((raw) => {
        const label = splitCategoryLabel(raw?.name || raw?.label || "");
        const letter = /^[A-D]$/i.test(String(raw?.letter || label.letter || ""))
          ? String(raw.letter || label.letter).toUpperCase()
          : null;
        const name = String(raw?.name || label.name || "").trim();
        const key = String(raw?.key || letter || slugify(name)).toLowerCase();
        const score = toNumber(raw?.score);
        const percent = toPercent(raw?.percent);
        const weight = toNumber(raw?.weight);
        return {
          key,
          letter,
          name: name || letter || "",
          score,
          percent,
          weight: isFiniteNumber(weight) && weight >= 0 ? weight : null
        };
      })
      .filter((category) => {
        if (!category.key || seen.has(category.key)) return false;
        seen.add(category.key);
        return Boolean(category.letter || category.name);
      });
  }

  function normalizeCriteria(rawCriteria, categories = []) {
    const result = { A: null, B: null, C: null, D: null };
    ["A", "B", "C", "D"].forEach((key) => {
      result[key] = toNumber(rawCriteria?.[key]);
    });
    categories.forEach((category) => {
      if (!category.letter || result[category.letter] !== null) return;
      if (isFiniteNumber(category.score)) result[category.letter] = category.score;
    });
    return result;
  }

  function weightedCategoryPercent(categories) {
    const scored = (categories || []).filter((category) => isFiniteNumber(category.percent));
    if (!scored.length) return null;
    const weighted = scored.filter((category) => isFiniteNumber(category.weight) && category.weight > 0);
    if (weighted.length) {
      const totalWeight = weighted.reduce((total, category) => total + category.weight, 0);
      if (totalWeight > 0) {
        return weighted.reduce((total, category) => total + category.percent * category.weight, 0) / totalWeight;
      }
    }
    return average(scored.map((category) => category.percent));
  }

  function weightedCategoryScore(categories) {
    const scored = (categories || []).filter((category) => isFiniteNumber(category.score));
    if (!scored.length) return null;
    const weighted = scored.filter((category) => isFiniteNumber(category.weight) && category.weight > 0);
    if (weighted.length) {
      const totalWeight = weighted.reduce((total, category) => total + category.weight, 0);
      if (totalWeight > 0) {
        return weighted.reduce((total, category) => total + category.score * category.weight, 0) / totalWeight;
      }
    }
    return average(scored.map((category) => category.score));
  }

  function isSkippedClass(className) {
    return /\badvisor(?:y)?\b|\bhomeroom\b|study\s*block|independent\s+study|study\s+hall|free\s+period|adv\s*\d*\b/i.test(String(className || ""));
  }

  function detectCoreRole(className) {
    const text = String(className || "");
    if (/\btheory\s+of\s+knowledge\b|\bTOK\b/i.test(text)) return CORE_ROLES.TOK;
    if (/\bextended\s+essay\b|\bEE\b/i.test(text)) return CORE_ROLES.EE;
    if (/\bcreativity\s*,?\s*activity\s*,?\s*service\b|\bCAS\b/i.test(text)) return CORE_ROLES.CAS;
    return null;
  }

  function normalizeSubjectText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function detectLanguage(text) {
    const clean = normalizeSubjectText(text);
    return LANGUAGE_PATTERNS.find((language) => language.re.test(clean)) || null;
  }

  function normalizeSubjectAliases(aliases) {
    if (!Array.isArray(aliases)) return [];
    const seen = new Set();
    return aliases
      .map((entry) => {
        const keyword = String(entry?.keyword || "").trim().replace(/\s+/g, " ");
        const area = entry?.area === "none" || CREDIT_AREAS.some((candidate) => candidate.key === entry?.area)
          ? entry.area
          : null;
        if (!keyword || !area) return null;
        const key = normalizeSubjectText(keyword);
        if (!key || seen.has(key)) return null;
        seen.add(key);
        return { keyword, area };
      })
      .filter(Boolean)
      .slice(0, 50);
  }

  function classifyCourse(raw, aliases = [], programmeHint = "") {
    const className = typeof raw === "string" ? raw : raw?.className;
    const classCode = typeof raw === "object" ? raw?.classCode : "";
    const text = normalizeSubjectText(`${className || ""} ${classCode || ""}`);
    const hint = programmeHint === PROGRAM.DP || programmeHint === PROGRAM.CERTIFICATE
      ? "DP"
      : programmeHint === PROGRAM.MYP
        ? "MYP"
        : programmeHint === PROGRAM.SCHOOL
          ? "SCHOOL"
          : /\bmyp\b|\bpyp\b/i.test(text)
            ? "MYP"
            : /\bdp\b|\bib\b/i.test(text)
              ? "DP"
              : "";

    if (!text) {
      return {
        area: "none",
        group: 0,
        groupLabel: "Non-credit",
        groupShort: "Non-credit",
        programme: "SCHOOL",
        confidence: "low",
        source: "none",
        matched: ""
      };
    }

    const coreRole = detectCoreRole(className);
    if (coreRole) {
      return {
        area: "none",
        group: 0,
        groupLabel: coreRole === "tok"
          ? "Core · Theory of Knowledge"
          : coreRole === "ee"
            ? "Core · Extended Essay"
            : "Core · CAS",
        groupShort: "DP Core",
        programme: hint === "MYP" ? "MYP" : "DP",
        confidence: "high",
        source: "ib",
        matched: coreRole
      };
    }

    // User-defined keyword rules win over the built-in IB taxonomy, except
    // for the DP core, which is always non-credit.
    for (const alias of normalizeSubjectAliases(aliases)) {
      if (text.includes(normalizeSubjectText(alias.keyword))) {
        const meta = CREDIT_AREAS.find((area) => area.key === alias.area);
        return {
          area: alias.area,
          group: 0,
          groupLabel: "Custom subject rule",
          groupShort: "Custom",
          programme: "CUSTOM",
          confidence: "custom",
          source: "custom",
          matched: alias.keyword,
          groupDetail: meta?.label || alias.area
        };
      }
    }

    for (const rule of SUBJECT_RULES) {
      if (rule.programme !== "ANY" && hint && rule.programme !== hint) continue;
      if (!rule.patterns.some((pattern) => pattern.test(text))) continue;
      let area = rule.area;
      if (area === "languageA" || area === "languageB") {
        const language = detectLanguage(text);
        area = language?.key === "english" ? "english" : language ? "foreignLanguage" : area === "languageB" ? "foreignLanguage" : "english";
      }
      const language = detectLanguage(text);
      return {
        area,
        group: rule.group,
        groupLabel: rule.groupLabel,
        groupShort: rule.groupShort,
        programme: rule.programme === "ANY" ? "SCHOOL" : rule.programme,
        confidence: rule.confidence,
        source: rule.programme === "ANY" || rule.programme === "SCHOOL" ? "school" : "ib",
        matched: rule.key,
        language: language?.label || ""
      };
    }

    const language = detectLanguage(text);
    if (language) {
      if (hint === "MYP") {
        const isEnglish = language.key === "english";
        return {
          area: isEnglish ? "english" : "foreignLanguage",
          group: isEnglish ? 1 : 2,
          groupLabel: isEnglish ? "Language and Literature" : "Language Acquisition",
          groupShort: isEnglish ? "MYP L&L" : "MYP Lang",
          programme: "MYP",
          confidence: "medium",
          source: "ib",
          matched: language.label,
          language: language.label
        };
      }
      if (hint === "DP") {
        const isLanguageB = /\bb\d*\b/.test(text) || /\bab initio\b/.test(text);
        return {
          area: language.key === "english" ? "english" : "foreignLanguage",
          group: isLanguageB ? 2 : 1,
          groupLabel: isLanguageB ? "Language Acquisition" : "Studies in Language and Literature",
          groupShort: isLanguageB ? "DP G2" : "DP G1",
          programme: "DP",
          confidence: "medium",
          source: "ib",
          matched: language.label,
          language: language.label
        };
      }
      return {
        area: language.key === "english" ? "english" : "foreignLanguage",
        group: 0,
        groupLabel: "Language",
        groupShort: "Language",
        programme: "SCHOOL",
        confidence: "medium",
        source: "school",
        matched: language.label,
        language: language.label
      };
    }

    return {
      area: "electives",
      group: 0,
      groupLabel: "Elective · needs review",
      groupShort: "Elective",
      programme: hint || "SCHOOL",
      confidence: "low",
      source: "fallback",
      matched: ""
    };
  }

  function detectCreditArea(className, aliases = [], programmeHint = "") {
    return classifyCourse({ className }, aliases, programmeHint).area;
  }

  function normalizeCreditPlan(plan = {}) {
    const requirements = {};
    CREDIT_AREAS.forEach((area) => {
      const value = toNumber(plan?.requirements?.[area.key]);
      requirements[area.key] = isFiniteNumber(value) && value >= 0 ? value : area.required;
    });
    return {
      initialized: Boolean(plan?.initialized),
      preset: plan?.preset === "custom" ? "custom" : "cic",
      requirements
    };
  }

  function detectProgram(raw, gradeKey) {
    if (Object.values(PROGRAM).includes(raw?.program)) return raw.program;
    const text = [raw?.className, raw?.classCode, raw?.programLabel, raw?.courseName]
      .filter(Boolean)
      .join(" ");
    if (/\b(?:IB\s*)?DP\b|\bDiploma\b|\bIB\b/i.test(text)) return PROGRAM.DP;
    if (/\bMYP\b|\bPYP\b/i.test(text)) return PROGRAM.MYP;
    if (raw?.isIB === true) return PROGRAM.DP;
    if (raw?.isIB === false && !gradeKey) return PROGRAM.SCHOOL;
    if (gradeKey?.scale === SCALE.IB7) return PROGRAM.DP;
    if (gradeKey?.scale === SCALE.MYP8) return PROGRAM.MYP;
    return PROGRAM.SCHOOL;
  }

  function detectScale(raw, program, gradeKey, categories, criteria) {
    if (raw?.scale === SCALE.IB7 || raw?.scale === SCALE.MYP8 || raw?.scale === SCALE.PERCENT) {
      return raw.scale;
    }
    if (gradeKey?.scale) return gradeKey.scale;
    if (program === PROGRAM.MYP) return SCALE.MYP8;
    if (program === PROGRAM.DP) return SCALE.IB7;

    const categoryScores = (categories || []).map((category) => category.score).filter(isFiniteNumber);
    const criterionScores = Object.values(criteria || {}).filter(isFiniteNumber);
    const allScores = [...categoryScores, ...criterionScores];
    if (allScores.some((score) => score > 7)) return SCALE.MYP8;

    const maxScore = toNumber(raw?.maxScore);
    if (maxScore === 7) return SCALE.IB7;
    if (maxScore === 8) return SCALE.MYP8;
    if (raw?.percent !== null && raw?.percent !== undefined) return SCALE.PERCENT;
    if (allScores.length) return SCALE.IB7;
    return SCALE.PERCENT;
  }

  function resolveCurrentScore(raw, scale, categories, criteria, gradeKey, percent) {
    const explicitCandidates = [
      raw?.currentScore,
      raw?.finalMastery,
      raw?.finalGrade,
      raw?.score
    ];
    for (const candidate of explicitCandidates) {
      const value = toNumber(candidate);
      if (!isFiniteNumber(value)) continue;
      if (scale === SCALE.IB7 && value >= 0 && value <= 7) return value;
      if (scale === SCALE.MYP8 && value >= 0 && value <= 8) return value;
      if (scale === SCALE.PERCENT && value >= 0 && value <= 100) return value;
    }

    if (scale === SCALE.IB7) {
      if (isFiniteNumber(percent)) return gradeFromPercent(percent, gradeKey?.boundaries);
      const categoryScore = weightedCategoryScore(categories);
      if (isFiniteNumber(categoryScore)) return categoryScore;
      const criterionValues = Object.values(criteria || {}).filter(isFiniteNumber);
      if (criterionValues.length) return average(criterionValues);
    }

    if (scale === SCALE.MYP8) {
      const mypTotal = mypCriteriaTotal(criteria, categories);
      if (isFiniteNumber(mypTotal)) return mypGradeFromTotal(mypTotal);
      const categoryScore = weightedCategoryScore(categories);
      if (isFiniteNumber(categoryScore)) return categoryScore;
    }

    return percent;
  }

  function mypCriteriaTotal(criteria, categories = []) {
    const values = ["A", "B", "C", "D"]
      .map((key) => criteria?.[key])
      .filter((value) => isFiniteNumber(value) && value >= 0 && value <= 8);
    if (values.length >= 2) return values.reduce((total, value) => total + value, 0);

    const categoryScores = (categories || [])
      .map((category) => category.score)
      .filter((value) => isFiniteNumber(value) && value >= 0 && value <= 8);
    if (categoryScores.length >= 2) return categoryScores.reduce((total, value) => total + value, 0);
    return null;
  }

  function percentFromScore(score, scale, gradeKey, mypTotal) {
    if (!isFiniteNumber(score)) return null;
    if (scale === SCALE.PERCENT) return clamp(score, 0, 100);
    if (scale === SCALE.MYP8) {
      if (isFiniteNumber(mypTotal)) return clamp((mypTotal / 32) * 100, 0, 100);
      return clamp((score / 7) * 100, 0, 100);
    }
    // Use the middle of the published boundary as a fair approximation when
    // Alma does not expose a percentage.
    const boundaries = gradeKey?.boundaries || DP_BOUNDARIES;
    const current = boundaries.find((entry) => entry.grade === Math.round(score));
    if (current) {
      const below = [...boundaries].sort((a, b) => b.min - a.min).find((entry) => entry.grade === current.grade - 1);
      const upper = current.max ?? (below ? below.min - 1 : 100);
      return clamp((current.min + upper) / 2, 0, 100);
    }
    return clamp((score / 7) * 100, 0, 100);
  }

  function normalizeClassGrade(raw = {}) {
    const categories = normalizeCategories(raw.categories);
    const criteria = normalizeCriteria(raw.criteria, categories);
    const gradeKey = normalizeGradeKey(raw.gradeKey);
    const program = detectProgram(raw, gradeKey);
    const scale = detectScale(raw, program, gradeKey, categories, criteria);
    const categoryPercent = weightedCategoryPercent(categories);
    const categoryScore = weightedCategoryScore(categories);
    const rawPercent = toPercent(raw.percent) ?? toPercent(raw.currentPercent);
    const mypTotal = scale === SCALE.MYP8 ? mypCriteriaTotal(criteria, categories) : null;

    let percent = rawPercent ?? categoryPercent;
    if (!isFiniteNumber(percent) && scale === SCALE.PERCENT) {
      percent = toNumber(raw.currentScore);
    }
    if (!isFiniteNumber(percent) && scale === SCALE.MYP8 && isFiniteNumber(mypTotal)) {
      percent = (mypTotal / 32) * 100;
    }

    const score = resolveCurrentScore(raw, scale, categories, criteria, gradeKey, percent);
    if (!isFiniteNumber(percent)) {
      percent = percentFromScore(score, scale, gradeKey, mypTotal);
    }

    let grade = null;
    let letter = null;
    let letterPoints = null;
    let mypGrade = null;

    if (scale === SCALE.IB7) {
      grade = isFiniteNumber(score) ? clamp(Math.round(score), 0, 7) : null;
    } else if (scale === SCALE.MYP8) {
      mypGrade = isFiniteNumber(mypTotal)
        ? mypGradeFromTotal(mypTotal)
        : isFiniteNumber(score)
          ? clamp(Math.round(score), 0, 7)
          : null;
      grade = mypGrade;
    } else {
      const band = letterForPercent(percent);
      letter = band?.letter || null;
      letterPoints = band?.points ?? null;
      grade = letterPoints;
    }

    const categoryBreakdown = categories.map((category) => {
      const categoryGrade = scale === SCALE.IB7 && isFiniteNumber(category.score)
        ? clamp(Math.round(category.score), 0, 7)
        : null;
      return {
        ...category,
        grade: categoryGrade,
        weightedPercent: isFiniteNumber(category.percent) && isFiniteNumber(category.weight)
          ? category.percent * category.weight
          : null
      };
    });

    return {
      classId: String(raw.classId || raw.url || raw.className || "").trim() || `class-${slugify(raw.className || "untitled")}`,
      routeClassId: raw.routeClassId || "",
      periodId: raw.periodId || "",
      periodLabel: raw.periodLabel || "",
      yearKey: raw.yearKey || "",
      yearLabel: raw.yearLabel || "",
      className: String(raw.className || "Untitled class").trim(),
      classCode: raw.classCode || "",
      teacherName: raw.teacherName || "",
      url: raw.url || "",
      room: raw.room || "",
      terms: Array.isArray(raw.terms) ? raw.terms.map(String) : [],
      coreRole: raw.coreRole || detectCoreRole(raw.className),
      skipped: Boolean(raw.skipped) || isSkippedClass(raw.className),
      letterGrade: /^[A-E]$/i.test(String(raw.letterGrade || "")) ? String(raw.letterGrade).toUpperCase() : null,
      creditArea: detectCreditArea(raw.className),
      categories: categoryBreakdown,
      criteria,
      gradeKey,
      program,
      scale,
      percent: round(percent, 1),
      score: round(score, 2),
      grade: isFiniteNumber(grade) ? grade : null,
      mypTotal: round(mypTotal, 1),
      mypGrade,
      letter,
      letterPoints,
      categoryPercent: round(categoryPercent, 1),
      categoryScore: round(categoryScore, 2),
      gradeUpdatedLabel: raw.gradeUpdatedLabel || "",
      source: raw.source || "alma"
    };
  }

  /* ------------------------------------------------------------------ */
  /* Per-class settings and GPA                                         */
  /* ------------------------------------------------------------------ */

  function normalizeClassSettingsEntry(entry = {}) {
    const creditArea = entry.creditArea === "auto" || entry.creditArea === "none"
      ? entry.creditArea
      : CREDIT_AREAS.some((area) => area.key === entry.creditArea)
        ? entry.creditArea
        : "auto";
    return {
      included: entry.included !== false,
      program: entry.program || "auto",
      level: LEVELS.includes(entry.level) ? entry.level : "",
      credits: isFiniteNumber(entry.credits) && entry.credits > 0 ? entry.credits : 1,
      creditsAuto: entry.creditsAuto !== false,
      countsForDiploma: entry.countsForDiploma !== false,
      creditArea,
      overrideGrade: isFiniteNumber(entry.overrideGrade) ? clamp(entry.overrideGrade, 0, 7) : null,
      overrideGpa: isFiniteNumber(entry.overrideGpa) ? clamp(entry.overrideGpa, 0, 4) : null
    };
  }

  function resolveClassSettings(raw, classSettings = {}, ibOverride = undefined, subjectAliases = []) {
    const stored = normalizeClassSettingsEntry(classSettings);
    let program = stored.program;
    if (program === "auto") {
      if (ibOverride === true) program = PROGRAM.DP;
      else if (ibOverride === false) program = PROGRAM.SCHOOL;
      else program = detectProgram(raw, normalizeGradeKey(raw?.gradeKey));
    }
    if (!Object.values(PROGRAM).includes(program)) program = PROGRAM.SCHOOL;
    const countsForDiploma = stored.countsForDiploma !== false && program === PROGRAM.DP;
    const classification = classifyCourse(raw, subjectAliases, program);
    const creditArea = stored.creditArea === "auto" ? classification.area : stored.creditArea;
    const areaMeta = CREDIT_AREAS.find((area) => area.key === creditArea) || null;
    const terms = Array.isArray(raw?.terms) ? raw.terms : [];
    const termCount = terms.length || 2;
    const autoCredits = round(termCount * (areaMeta?.perSemester ?? 0.5), 2);
    return {
      included: stored.included,
      program,
      programSetting: stored.program,
      level: program === PROGRAM.DP || program === PROGRAM.CERTIFICATE ? stored.level : "",
      credits: stored.creditsAuto ? autoCredits : stored.credits,
      creditsAuto: stored.creditsAuto,
      autoCredits,
      terms,
      countsForDiploma,
      creditArea,
      creditAreaSetting: stored.creditArea,
      creditAreaLabel: areaMeta?.label || "Not counted",
      creditPerSemester: areaMeta?.perSemester ?? 0.5,
      ibGroupKey: classification.matched,
      ibGroupNumber: classification.group,
      ibGroupLabel: classification.groupLabel,
      ibGroupShort: classification.groupShort,
      ibProgramme: classification.programme,
      ibConfidence: classification.confidence,
      ibSource: classification.source,
      ibLanguage: classification.language || "",
      overrideGrade: stored.overrideGrade,
      overrideGpa: stored.overrideGpa
    };
  }

  function gpaForGrade(grade, program, scale, percent, presetKey = "ib-standard", letterPoints = null) {
    if (!isFiniteNumber(grade) && !isFiniteNumber(percent)) return null;
    const preset = GPA_PRESETS[presetKey] || GPA_PRESETS["ib-standard"];

    // "School" changes the reporting programme, not the underlying grading
    // scale. An IB 1-7 course marked as School must still use 5 -> 3.3, not
    // read 65% as a US letter D. Only a genuine percentage-scale course uses
    // the letter-band conversion.
    if (program === PROGRAM.SCHOOL && scale === SCALE.PERCENT) {
      return isFiniteNumber(letterPoints) ? letterPoints : (letterForPercent(percent)?.points ?? null);
    }
    if (isFiniteNumber(grade)) {
      const index = clamp(Math.round(grade), 0, 7);
      return preset.points[index] ?? null;
    }
    return null;
  }

  function enrichClass(raw, classSettings = {}, settings = DEFAULT_SETTINGS, ibOverride = undefined) {
    const normalized = normalizeClassGrade(raw);
    const resolved = resolveClassSettings(raw, classSettings, ibOverride, settings.subjectAliases);
    const program = resolved.program;
    const scale = program === PROGRAM.DP || program === PROGRAM.CERTIFICATE
      ? SCALE.IB7
      : program === PROGRAM.MYP
        ? SCALE.MYP8
        : normalized.scale;

    // Re-normalize when the student overrides the program: the same Alma
    // percentages must be read through the correct scale.
    let base = normalized;
    if (program !== normalized.program) {
      base = normalizeClassGrade({
        ...raw,
        program,
        scale,
        isIB: program === PROGRAM.DP || program === PROGRAM.CERTIFICATE
      });
      base.program = program;
      base.scale = scale;
    }

    const grade = isFiniteNumber(resolved.overrideGrade)
      ? resolved.overrideGrade
      : base.grade;
    const percent = isFiniteNumber(base.percent)
      ? base.percent
      : percentFromScore(grade, scale, base.gradeKey, base.mypTotal);
    const gpa = isFiniteNumber(resolved.overrideGpa)
      ? resolved.overrideGpa
      : isFiniteNumber(resolved.overrideGrade)
        ? gpaForGrade(grade, PROGRAM.DP, SCALE.IB7, percent, settings.gpaPreset)
        : gpaForGrade(grade, program, scale, percent, settings.gpaPreset, base.letterPoints);

    const programLabel = program === PROGRAM.DP || program === PROGRAM.CERTIFICATE
      ? resolved.level
        ? `${PROGRAM_LABELS[program]} · ${resolved.level}`
        : PROGRAM_LABELS[program]
      : PROGRAM_LABELS[program] || "School";
    const creditRequired = resolved.creditArea === "none"
      ? 0
      : (settings.creditPlan?.requirements?.[resolved.creditArea]
        ?? CREDIT_AREAS.find((area) => area.key === resolved.creditArea)?.required
        ?? 0);

    return {
      ...base,
      program,
      programSetting: resolved.programSetting,
      coreRole: base.coreRole,
      skipped: base.skipped,
      creditArea: resolved.creditArea,
      creditAreaSetting: resolved.creditAreaSetting,
      creditAreaLabel: resolved.creditAreaLabel,
      creditRequired,
      creditPerSemester: resolved.creditPerSemester,
      creditsAuto: resolved.creditsAuto,
      autoCredits: resolved.autoCredits,
      terms: resolved.terms,
      ibGroupKey: resolved.ibGroupKey,
      ibGroupNumber: resolved.ibGroupNumber,
      ibGroupLabel: resolved.ibGroupLabel,
      ibGroupShort: resolved.ibGroupShort,
      ibProgramme: resolved.ibProgramme,
      ibConfidence: resolved.ibConfidence,
      ibSource: resolved.ibSource,
      ibLanguage: resolved.ibLanguage,
      scale,
      included: resolved.included && !base.skipped,
      level: resolved.level,
      credits: resolved.credits,
      countsForDiploma: resolved.countsForDiploma,
      overrideGrade: resolved.overrideGrade,
      overrideGpa: resolved.overrideGpa,
      grade,
      percent: round(percent, 1),
      gpa: round(gpa, 2),
      programLabel,
      gradeLabel: buildGradeLabel({ ...base, grade, percent, letter: base.letter, scale, program, mypTotal: base.mypTotal })
    };
  }

  function buildGradeLabel(classGrade) {
    if (classGrade.coreRole) {
      const role = String(classGrade.coreRole).toUpperCase();
      const detected = classGrade.letterGrade ? ` · ${classGrade.letterGrade}` : "";
      return `${role} core${detected}`;
    }
    if (classGrade.program === PROGRAM.MYP) {
      if (isFiniteNumber(classGrade.mypTotal)) {
        return `${classGrade.mypTotal}/32 · MYP ${classGrade.grade ?? "—"}`;
      }
      return `MYP ${classGrade.grade ?? "—"}`;
    }
    if (classGrade.program === PROGRAM.DP || classGrade.program === PROGRAM.CERTIFICATE) {
      return `${classGrade.grade ?? "—"} / 7`;
    }
    if (isFiniteNumber(classGrade.percent)) {
      return classGrade.letter ? `${classGrade.percent}% · ${classGrade.letter}` : `${classGrade.percent}%`;
    }
    return classGrade.grade === null ? "No grade" : String(classGrade.grade);
  }

  /* ------------------------------------------------------------------ */
  /* IB Diploma                                                         */
  /* ------------------------------------------------------------------ */

  function selectDiplomaSubjects(dpClasses, maxSubjects = 6) {
    const sorted = [...(dpClasses || [])].sort((a, b) => (b.grade ?? -1) - (a.grade ?? -1));
    const selected = [];
    const take = (candidate) => {
      if (!candidate || selected.includes(candidate) || selected.length >= maxSubjects) return;
      selected.push(candidate);
    };

    sorted.filter((entry) => entry.level === "HL").slice(0, 3).forEach(take);
    sorted.filter((entry) => entry.level === "SL").slice(0, 3).forEach(take);
    sorted.forEach(take);
    return selected.sort((a, b) => (b.grade ?? -1) - (a.grade ?? -1));
  }

  function calculateDiploma(classes, settings = DEFAULT_SETTINGS) {
    const dpClasses = (classes || []).filter((entry) => {
      return entry.included
        && entry.program === PROGRAM.DP
        && !entry.coreRole
        && entry.countsForDiploma
        && isFiniteNumber(entry.grade);
    });
    const selected = selectDiplomaSubjects(dpClasses, 6);
    const hl = selected.filter((entry) => entry.level === "HL");
    const sl = selected.filter((entry) => entry.level === "SL");
    const unknown = selected.filter((entry) => !entry.level);
    const tokEnabled = settings?.core?.tokEnabled !== false;
    const eeEnabled = settings?.core?.eeEnabled !== false;
    const casEnabled = settings?.core?.casEnabled !== false;
    const detectedTok = (classes || []).find((entry) => entry.coreRole === CORE_ROLES.TOK && entry.letterGrade)?.letterGrade || "";
    const detectedEe = (classes || []).find((entry) => entry.coreRole === CORE_ROLES.EE && entry.letterGrade)?.letterGrade || "";
    const effectiveTok = settings?.core?.tok || detectedTok;
    const effectiveEe = settings?.core?.ee || detectedEe;
    const core = tokEnabled && eeEnabled
      ? corePoints(effectiveTok, effectiveEe)
      : { points: 0, pending: true, hasE: false };
    const subjectPoints = sum(selected.map((entry) => entry.grade));
    const hlPoints = sum(hl.map((entry) => entry.grade));
    const total = subjectPoints + core.points;
    const gradeOnes = selected.filter((entry) => entry.grade === 1).length;
    const hlTwos = hl.filter((entry) => entry.grade === 2).length;
    const totalTwos = selected.filter((entry) => entry.grade === 2).length;
    const cas = settings?.core?.cas;
    const pending = [];

    if (!selected.length) pending.push("No DP subjects yet");
    if (selected.length < 6) pending.push(`${selected.length}/6 subjects counted`);
    if (hl.length < 3) pending.push(`${hl.length}/3 HL courses marked`);
    if (sl.length < 3) pending.push(`${sl.length}/3 SL courses marked`);
    if (unknown.length) pending.push("Some courses need an HL/SL level");
    if (!tokEnabled || !eeEnabled) pending.push("TOK/EE are not included");
    else if (!effectiveTok || !effectiveEe) {
      pending.push(!effectiveTok && !effectiveEe ? "Set TOK and EE grades" : !effectiveTok ? "Set TOK grade" : "Set EE grade");
    }
    if (!casEnabled) pending.push("CAS is not included");
    else if (cas === null || cas === undefined) pending.push("Set CAS completion");

    const checks = [
      {
        key: "subjects",
        label: "Six subjects",
        pass: selected.length === 6,
        pending: selected.length < 6,
        detail: `${selected.length} of 6 selected`
      },
      {
        key: "hl",
        label: "Three HL courses",
        pass: hl.length >= 3,
        pending: hl.length < 3,
        detail: `${hl.length} HL`
      },
      {
        key: "sl",
        label: "Three SL courses",
        pass: sl.length >= 3,
        pending: sl.length < 3,
        detail: `${sl.length} SL`
      },
      {
        key: "points",
        label: "24 points minimum",
        pass: total >= 24,
        pending: false,
        detail: `${total} projected`
      },
      {
        key: "hlPoints",
        label: "12 points at HL",
        pass: hlPoints >= 12,
        pending: hl.length < 3,
        detail: `${hlPoints} HL points`
      },
      {
        key: "noOnes",
        label: "No grade 1",
        pass: gradeOnes === 0,
        pending: false,
        detail: gradeOnes ? `${gradeOnes} grade 1${gradeOnes === 1 ? "" : "s"}` : "Clear"
      },
      {
        key: "hlTwos",
        label: "Max two HL grade 2s",
        pass: hlTwos <= 2,
        pending: false,
        detail: `${hlTwos} at HL`
      },
      {
        key: "totalTwos",
        label: "Max three grade 2s total",
        pass: totalTwos <= 3,
        pending: false,
        detail: `${totalTwos} total`
      },
      {
        key: "core",
        label: "TOK / EE not grade E",
        pass: tokEnabled && eeEnabled && !core.pending && !core.hasE,
        pending: !tokEnabled || !eeEnabled || core.pending,
        detail: !tokEnabled || !eeEnabled
          ? "Not included"
          : core.pending
            ? !effectiveTok && !effectiveEe
              ? "Set TOK and EE"
              : !effectiveTok
                ? "Set TOK"
                : !effectiveEe
                  ? "Set EE"
                  : "Not set"
            : core.hasE
              ? "Grade E"
              : `${core.points} bonus`
      },
      {
        key: "cas",
        label: "CAS complete",
        pass: casEnabled && cas === true,
        pending: !casEnabled || cas === null || cas === undefined,
        detail: !casEnabled ? "Not included" : cas === true ? "Complete" : cas === false ? "Not complete" : "Not set"
      }
    ];

    const hardFail = gradeOnes > 0
      || hlTwos > 2
      || totalTwos > 3
      || (tokEnabled && eeEnabled && core.hasE && !core.pending)
      || (casEnabled && cas === false);
    let status = "on-track";
    if (!selected.length) status = "incomplete";
    else if (hardFail || total < 24) status = "not-eligible";
    else if (!pending.length && checks.every((check) => check.pass)) status = "eligible";
    else status = "on-track";

    return {
      applicable: true,
      selected,
      subjects: selected.length,
      points: subjectPoints,
      subjectMax: selected.length * 7,
      hlCount: hl.length,
      slCount: sl.length,
      unknownLevelCount: unknown.length,
      hlPoints,
      corePoints: core.points,
      corePending: core.pending,
      coreHasE: core.hasE,
      coreEnabled: tokEnabled && eeEnabled,
      casEnabled,
      coreDetected: {
        tok: (classes || []).some((entry) => entry.coreRole === CORE_ROLES.TOK),
        ee: (classes || []).some((entry) => entry.coreRole === CORE_ROLES.EE),
        cas: (classes || []).some((entry) => entry.coreRole === CORE_ROLES.CAS),
        grades: { tok: detectedTok, ee: detectedEe }
      },
      total,
      max: 45,
      cas,
      status,
      pending,
      checks
    };
  }

  /* ------------------------------------------------------------------ */
  /* Summary                                                            */
  /* ------------------------------------------------------------------ */

  function calculateSummary(classes, settings = DEFAULT_SETTINGS) {
    const list = classes || [];
    const included = list.filter((entry) => entry.included);
    const graded = included.filter((entry) => isFiniteNumber(entry.gpa));
    const creditsFor = (entry) => settings.weightCredits ? (entry.credits || 1) : 1;
    const gpa = weightedAverage(graded.map((entry) => ({ value: entry.gpa, weight: creditsFor(entry) })));
    const gpaUnweighted = average(graded.map((entry) => entry.gpa));
    const averagePercent = weightedAverage(
      included
        .filter((entry) => isFiniteNumber(entry.percent))
        .map((entry) => ({ value: entry.percent, weight: creditsFor(entry) }))
    );
    const dpClasses = graded.filter((entry) => entry.program === PROGRAM.DP && !entry.coreRole);
    const certificateClasses = graded.filter((entry) => entry.program === PROGRAM.CERTIFICATE && !entry.coreRole);
    const mypClasses = graded.filter((entry) => entry.program === PROGRAM.MYP);
    const gradeAverageValues = included
      .filter((entry) => !entry.coreRole)
      .map((entry) => {
        if ((entry.scale === SCALE.IB7 || entry.scale === SCALE.MYP8) && isFiniteNumber(entry.grade)) {
          return entry.grade;
        }
        if (isFiniteNumber(entry.percent)) {
          return gradeFromPercent(entry.percent, entry.gradeKey?.boundaries || DP_BOUNDARIES);
        }
        if (isFiniteNumber(entry.grade) && entry.grade >= 0 && entry.grade <= 7) {
          return entry.grade;
        }
        return null;
      })
      .filter(isFiniteNumber);
    const gradeAverage = average(gradeAverageValues);
    const ib = calculateIbSummary(included, settings);
    const credits = graded.reduce((total, entry) => total + (entry.credits || 1), 0);
    const sorted = [...graded].sort((a, b) => b.gpa - a.gpa);

    return {
      totalCount: list.length,
      selectedCount: included.length,
      includedCount: graded.length,
      gradedCount: graded.length,
      credits: round(credits, 2),
      gpa: round(gpa, 2),
      gpaUnweighted: round(gpaUnweighted, 2),
      averagePercent: round(averagePercent, 1),
      gradeAverage: round(gradeAverage, 2),
      gradeAverageCount: gradeAverageValues.length,
      gradeAverageEstimate: isFiniteNumber(averagePercent)
        ? round((averagePercent / 100) * 7, 2)
        : null,
      ib,
      dpCount: dpClasses.length,
      certificateCount: certificateClasses.length,
      ibCount: dpClasses.length + certificateClasses.length,
      mypCount: mypClasses.length,
      bestClass: sorted[0] || null,
      lowestClass: sorted[sorted.length - 1] || null,
      // Backwards-compatible aliases for older cached snapshots.
      globalGpa: round(gpa, 2),
      globalAverage: round(averagePercent, 1)
    };
  }

  function calculateCreditSummary(classes, settings = DEFAULT_SETTINGS) {
    const plan = normalizeCreditPlan(settings?.creditPlan);
    const rows = CREDIT_AREAS.map((area) => {
      const relevant = (classes || []).filter((entry) => {
        return entry.included && entry.creditArea === area.key && isFiniteNumber(entry.credits) && entry.credits > 0;
      });
      const earned = round(sum(relevant.map((entry) => entry.credits)), 2);
      const required = plan.requirements[area.key] ?? area.required;
      return {
        ...area,
        required,
        earned,
        remaining: round(Math.max(0, required - earned), 2),
        percent: required > 0 ? round((earned / required) * 100, 0) : 0,
        courseCount: relevant.length
      };
    });
    const totalRequired = round(sum(rows.map((row) => row.required)), 2);
    const totalEarned = round(sum(rows.map((row) => row.earned)), 2);
    const unassigned = (classes || []).filter((entry) => {
      return entry.included && !entry.coreRole && entry.creditArea === "none" && isFiniteNumber(entry.credits) && entry.credits > 0;
    }).length;

    return {
      rows,
      totalRequired,
      totalEarned,
      percent: totalRequired > 0 ? round((totalEarned / totalRequired) * 100, 0) : 0,
      complete: totalEarned >= totalRequired,
      unassigned,
      plan
    };
  }

  function inferGradeLevel(classes) {
    const counts = new Map();
    (classes || []).forEach((entry) => {
      const name = String(entry.className || "");
      const matches = name.match(/\b(8|9|10|11|12)(?:th|[a-z])?\b/gi) || [];
      matches.forEach((match) => {
        const grade = parseInt(match, 10);
        if (!Number.isFinite(grade)) return;
        counts.set(grade, (counts.get(grade) || 0) + 1);
      });
    });
    if (!counts.size) return null;
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  }

  function nextYearLabel(label) {
    const match = String(label || "").match(/\b(20\d{2})\s*[-–]\s*(\d{2,4})\b/);
    if (!match) return "";
    const start = Number(match[1]) + 1;
    const end = match[2].length === 2
      ? String(Number(match[1]) + 2).slice(-2)
      : String(Number(match[1]) + 2);
    return `${start}-${end}`;
  }

  function calculateCreditSummaryByYears(currentClasses, yearSnapshots = {}, settings = DEFAULT_SETTINGS, activeYear = null) {
    const snapshots = yearSnapshots || {};
    const activeKey = activeYear?.key || null;
    const activeSnapshot = (activeKey && snapshots[activeKey])
      || Object.values(snapshots).find((snapshot) => snapshot?.year?.label === activeYear?.label)
      || null;
    const years = [];

    Object.entries(snapshots).forEach(([key, snapshot]) => {
      if (!snapshot) return;
      const label = snapshot.year?.label || key;
      years.push({
        key,
        label,
        classes: snapshot.classes || []
      });
    });

    // If the active year is not stored yet, use the live class list so the
    // first sync still contributes to the cumulative total.
    const hasActiveYear = years.some((year) => {
      return year.key === activeKey || (activeYear?.label && year.label === activeYear.label);
    });
    if (!activeSnapshot || !activeSnapshot.classes?.length || !hasActiveYear) {
      years.push({
        key: activeKey || "current-year",
        label: activeYear?.label || "Current year",
        classes: currentClasses || []
      });
    }

    const allYears = Array.from(new Map(years.map((year) => [year.key, year])).values())
      .map((year) => ({ ...year, gradeLevel: inferGradeLevel(year.classes) }))
      .sort((a, b) => parseInt(String(a.label).slice(0, 4), 10) - parseInt(String(b.label).slice(0, 4), 10));
    const uniqueYears = allYears.filter((year) => year.gradeLevel === null || year.gradeLevel >= 9);
    const excludedYears = allYears.filter((year) => year.gradeLevel !== null && year.gradeLevel < 9);

    // If no course name exposes a grade, fall back to chronological grades
    // starting at Grade 9 so the four-column planner still works.
    if (!uniqueYears.some((year) => year.gradeLevel)) {
      uniqueYears.slice(-4).forEach((year, index) => {
        year.gradeLevel = 9 + index;
      });
    }

    const rows = CREDIT_AREAS.map((area) => {
      const byYear = {};
      const byYearSemesters = {};
      let earned = 0;
      let courseCount = 0;
      uniqueYears.forEach((year) => {
        const relevant = (year.classes || []).filter((entry) => {
          return entry.included && entry.creditArea === area.key && isFiniteNumber(entry.credits) && entry.credits > 0;
        });
        const value = round(sum(relevant.map((entry) => entry.credits)), 2);
        byYear[year.key] = value;
        const semesters = {};
        relevant.forEach((entry) => {
          const terms = Array.isArray(entry.terms) ? entry.terms : [];
          if (terms.length) {
            const perTerm = entry.credits / terms.length;
            terms.forEach((term) => {
              semesters[term] = round((semesters[term] || 0) + perTerm, 2);
            });
          } else {
            semesters.total = round((semesters.total || 0) + entry.credits, 2);
          }
        });
        byYearSemesters[year.key] = semesters;
        earned += value;
        courseCount += relevant.length;
      });
      const required = settings.creditPlan?.requirements?.[area.key] ?? area.required;
      return {
        ...area,
        required,
        earned: round(earned, 2),
        remaining: round(Math.max(0, required - earned), 2),
        percent: required > 0 ? round((earned / required) * 100, 0) : 0,
        courseCount,
        byYear,
        byYearSemesters
      };
    });

    const yearRows = uniqueYears.map((year) => {
      const yearClasses = year.classes || [];
      return {
        key: year.key,
        label: year.label,
        gradeLevel: year.gradeLevel,
        totalEarned: round(sum(rows.map((row) => row.byYear[year.key] || 0)), 2),
        courseCount: yearClasses.filter((entry) => entry.included && entry.creditArea !== "none").length
      };
    });

    const storedByGrade = new Map();
    uniqueYears.forEach((year) => {
      if (!year.gradeLevel) return;
      const previous = storedByGrade.get(year.gradeLevel);
      if (!previous || parseInt(String(year.label).slice(0, 4), 10) > parseInt(String(previous.label).slice(0, 4), 10)) {
        storedByGrade.set(year.gradeLevel, year);
      }
    });
    const maxStoredGrade = Math.max(0, ...Array.from(storedByGrade.keys()));
    const latestYear = uniqueYears[uniqueYears.length - 1];
    const futureLabel = nextYearLabel(latestYear?.label);
    const gradeColumns = [9, 10, 11, 12].map((grade) => {
      const year = storedByGrade.get(grade);
      const inferredLabel = year?.label || (grade === maxStoredGrade + 1 ? futureLabel : "");
      return {
        gradeLevel: grade,
        key: year?.key || `grade-${grade}`,
        label: inferredLabel,
        stored: Boolean(year),
        totalEarned: year
          ? round(sum(rows.map((row) => row.byYear[year.key] || 0)), 2)
          : 0,
        courseCount: year
          ? year.classes.filter((entry) => entry.included && entry.creditArea !== "none").length
          : 0
      };
    });

    const totalRequired = round(sum(rows.map((row) => row.required)), 2);
    const totalEarned = round(sum(rows.map((row) => row.earned)), 2);
    const unassigned = uniqueYears.reduce((total, year) => {
      return total + (year.classes || []).filter((entry) => {
        return entry.included && !entry.coreRole && entry.creditArea === "none" && isFiniteNumber(entry.credits) && entry.credits > 0;
      }).length;
    }, 0);

    return {
      rows,
      years: yearRows,
      gradeColumns,
      excludedYears,
      totalRequired,
      totalEarned,
      percent: totalRequired > 0 ? round((totalEarned / totalRequired) * 100, 0) : 0,
      complete: totalEarned >= totalRequired,
      unassigned,
      plan: normalizeCreditPlan(settings?.creditPlan)
    };
  }

  function calculateIbSummary(classes, settings) {
    const ibClasses = (classes || []).filter((entry) => {
      return (entry.program === PROGRAM.DP || entry.program === PROGRAM.CERTIFICATE)
        && !entry.coreRole
        && isFiniteNumber(entry.grade);
    });
    const track = settings?.track || TRACK.DIPLOMA;
    const diploma = track === TRACK.DIPLOMA ? calculateDiploma(classes, settings) : null;
    const subjects = track === TRACK.CERTIFICATE
      ? [...ibClasses].sort((a, b) => b.grade - a.grade)
      : (diploma?.selected || []);
    const detectedTok = (classes || []).find((entry) => entry.coreRole === CORE_ROLES.TOK && entry.letterGrade)?.letterGrade || "";
    const detectedEe = (classes || []).find((entry) => entry.coreRole === CORE_ROLES.EE && entry.letterGrade)?.letterGrade || "";
    const points = track === TRACK.CERTIFICATE
      ? sum(subjects.map((entry) => entry.grade))
      : (diploma?.points || 0);
    const averageGrade = average(subjects.map((entry) => entry.grade));

    return {
      applicable: track !== TRACK.SCHOOL && ibClasses.length > 0,
      track,
      subjectCount: subjects.length,
      availableSubjects: ibClasses.length,
      points,
      maxPoints: track === TRACK.CERTIFICATE ? subjects.length * 7 : 42,
      averageGrade: round(averageGrade, 2),
      corePoints: diploma?.corePoints || 0,
      corePending: diploma?.corePending || false,
      coreEnabled: diploma?.coreEnabled ?? true,
      casEnabled: diploma?.casEnabled ?? true,
      coreDetected: {
        tok: (classes || []).some((entry) => entry.coreRole === CORE_ROLES.TOK),
        ee: (classes || []).some((entry) => entry.coreRole === CORE_ROLES.EE),
        cas: (classes || []).some((entry) => entry.coreRole === CORE_ROLES.CAS),
        grades: { tok: detectedTok, ee: detectedEe }
      },
      total: track === TRACK.CERTIFICATE ? points : (diploma?.total || 0),
      max: track === TRACK.CERTIFICATE ? subjects.length * 7 : 45,
      diploma,
      certificate: track === TRACK.CERTIFICATE ? {
        subjects,
        points,
        max: subjects.length * 7
      } : null
    };
  }

  /* ------------------------------------------------------------------ */
  /* Year comparison                                                    */
  /* ------------------------------------------------------------------ */

  function mergeYearOrder(existing, years) {
    const byKey = new Map();
    [...(existing || []), ...(years || [])].filter(Boolean).forEach((year) => {
      const normalized = normalizeYear(year);
      byKey.set(normalized.key, normalized);
    });
    return Array.from(byKey.values()).sort((a, b) => {
      return parseInt(String(b.label || "").slice(0, 4), 10) - parseInt(String(a.label || "").slice(0, 4), 10);
    });
  }

  function normalizeYear(year) {
    if (year?.key && year?.label) return { key: year.key, label: year.label };
    const label = year?.label || inferCurrentSchoolYear();
    return {
      key: year?.key || slugify(label) || "current-year",
      label
    };
  }

  function inferCurrentSchoolYear() {
    const now = new Date();
    const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}-${String(start + 1).slice(-2)}`;
  }

  function calculateYearComparison(yearSnapshots, yearOrder = [], activeYear = null) {
    const snapshots = yearSnapshots || {};
    const orderedKeys = (yearOrder || [])
      .map((year) => year?.key)
      .filter((key) => key && snapshots[key]);
    Object.keys(snapshots).forEach((key) => {
      if (!orderedKeys.includes(key)) orderedKeys.push(key);
    });

    const rows = orderedKeys.map((key) => {
      const snapshot = snapshots[key] || {};
      const summary = snapshot.summary || calculateSummary(snapshot.classes || []);
      return {
        key,
        label: snapshot.year?.label || key,
        syncedAt: snapshot.syncedAt || "",
        summary,
        gpa: summary.gpa ?? null,
        averagePercent: summary.averagePercent ?? null,
        active: activeYear?.key === key
      };
    });

    const values = rows.filter((row) => isFiniteNumber(row.gpa));
    const currentIndex = rows.findIndex((row) => row.active);
    const current = currentIndex >= 0 ? rows[currentIndex] : rows[0] || null;
    let previous = null;
    if (currentIndex >= 0) {
      previous = rows.slice(currentIndex + 1).find((row) => isFiniteNumber(row.gpa)) || null;
    } else {
      previous = values[1] || null;
    }
    const best = [...rows].filter((row) => isFiniteNumber(row.gpa)).sort((a, b) => b.gpa - a.gpa)[0] || null;

    return {
      rows,
      current,
      previous,
      best,
      gpaDelta: current && previous && isFiniteNumber(current.gpa) && isFiniteNumber(previous.gpa)
        ? current.gpa - previous.gpa
        : null,
      averageDelta: current && previous && isFiniteNumber(current.averagePercent) && isFiniteNumber(previous.averagePercent)
        ? current.averagePercent - previous.averagePercent
        : null
    };
  }

  /* ------------------------------------------------------------------ */
  /* State helpers                                                      */
  /* ------------------------------------------------------------------ */

  function normalizeSettings(settings = {}) {
    return {
      ...DEFAULT_SETTINGS,
      ...settings,
      core: {
        ...DEFAULT_SETTINGS.core,
        ...(settings.core || {})
      },
      creditPlan: normalizeCreditPlan(settings.creditPlan || DEFAULT_SETTINGS.creditPlan),
      subjectAliases: normalizeSubjectAliases(settings.subjectAliases),
      targetGpa: isFiniteNumber(settings.targetGpa) ? settings.targetGpa : null
    };
  }

  function migratePreferences(stored = {}) {
    const settings = normalizeSettings(stored.settings || {});
    const classSettings = { ...(stored.classSettings || {}) };
    const excluded = Array.isArray(stored.excludedClassIds) ? stored.excludedClassIds : [];
    const overrides = stored.ibOverrides || {};

    excluded.forEach((classId) => {
      classSettings[classId] = { ...(classSettings[classId] || {}), included: false };
    });
    Object.entries(overrides).forEach(([classId, value]) => {
      classSettings[classId] = {
        ...(classSettings[classId] || {}),
        program: value ? PROGRAM.DP : PROGRAM.SCHOOL
      };
    });

    return { settings, classSettings };
  }

  function enrichClassList(classes, classSettings = {}, settings = DEFAULT_SETTINGS, ibOverrides = {}) {
    return (classes || []).map((entry) => {
      const classId = String(entry?.classId || entry?.url || "").trim();
      return enrichClass(entry, classSettings[classId], settings, ibOverrides[classId]);
    });
  }

  function buildState(stored = {}) {
    const { settings, classSettings } = migratePreferences(stored);
    const activeSnapshot = stored.activeYear?.key ? stored.yearSnapshots?.[stored.activeYear.key] : null;
    const sourceClasses = stored.classes?.length ? stored.classes : activeSnapshot?.classes;
    const skippedCount = (sourceClasses || []).filter((entry) => isSkippedClass(entry.className)).length;
    const classes = enrichClassList(sourceClasses, classSettings, settings, stored.ibOverrides)
      .filter((entry) => !entry.skipped);
    const summary = calculateSummary(classes, settings);
    const yearSnapshots = {};

    Object.entries(stored.yearSnapshots || {}).forEach(([key, snapshot]) => {
      const snapshotSettings = {
        ...settings,
        track: settings.track
      };
      const snapshotClasses = enrichClassList(snapshot.classes, classSettings, snapshotSettings, stored.ibOverrides)
        .filter((entry) => !entry.skipped);
      yearSnapshots[key] = {
        ...snapshot,
        classes: snapshotClasses,
        summary: calculateSummary(snapshotClasses, snapshotSettings)
      };
    });

    const yearComparison = calculateYearComparison(yearSnapshots, stored.yearOrder, stored.activeYear);
    const creditSummary = calculateCreditSummaryByYears(classes, yearSnapshots, settings, stored.activeYear);

    return {
      ...DEFAULT_STATE,
      classes,
      skippedCount,
      creditSummary,
      activeYear: stored.activeYear || null,
      yearSnapshots,
      yearOrder: stored.yearOrder || [],
      classSettings,
      settings,
      lastSync: stored.lastSync || null,
      status: stored.status || "idle",
      error: stored.error || "",
      loginRequired: Boolean(stored.loginRequired),
      summary,
      yearComparison
    };
  }

  /* ------------------------------------------------------------------ */
  /* Demo state for the standalone preview                              */
  /* ------------------------------------------------------------------ */

  function demoClass(overrides = {}) {
    return {
      classId: overrides.classId || slugify(overrides.className || "class"),
      className: overrides.className || "Course",
      teacherName: overrides.teacherName || "",
      classCode: overrides.classCode || "",
      periodLabel: overrides.periodLabel || "",
      terms: overrides.terms || ["S1", "S2"],
      yearKey: overrides.yearKey || "2026-2027",
      yearLabel: overrides.yearLabel || "2026-2027",
      categories: overrides.categories || [],
      criteria: overrides.criteria || {},
      percent: overrides.percent ?? null,
      finalMastery: overrides.finalMastery ?? null,
      gradeKey: overrides.gradeKey || {
        name: "DP Grading Scale",
        scale: "ib7",
        boundaries: DP_BOUNDARIES
      },
      gradeUpdatedLabel: overrides.gradeUpdatedLabel || "",
      ...overrides
    };
  }

  function category(letter, name, score, percent, weight) {
    return { key: letter ? letter.toLowerCase() : slugify(name), letter, name, score, percent, weight };
  }

  function createDemoState() {
    const settings = normalizeSettings({
      track: TRACK.DIPLOMA,
      gpaPreset: "ib-standard",
      targetGpa: 3.8,
      weightCredits: true,
      core: { tok: "B", ee: "C", cas: true }
    });

    const classes = [
      demoClass({
        classId: "dp-business",
        className: "DP Business Management 11",
        classCode: "BUS11",
        teacherName: "Ms. Rivera",
        periodLabel: "B4",
        percent: 68,
        finalMastery: 5,
        gradeUpdatedLabel: "Nov 17",
        categories: [
          category("C", "Evaluation", 7, 95, 20),
          category("B", "Analysis", 4, 57, 20),
          category("A", "Knowledge/Understanding", 4, 60, 35)
        ]
      }),
      demoClass({
        classId: "dp-english",
        className: "DP English B1",
        classCode: "ENG11",
        teacherName: "Mr. Chen",
        periodLabel: "A4",
        percent: 74,
        finalMastery: 5,
        gradeUpdatedLabel: "Dec 2",
        categories: [
          category(null, "Comprehending Texts", 5, 71, 20),
          category(null, "Presenting and Organizing", 6, 85, 20),
          category(null, "Using Language", 5, 71, 20),
          category(null, "Producing Texts", 5, 71, 25)
        ]
      }),
      demoClass({
        classId: "dp-physics",
        className: "DP Physics 1",
        classCode: "PHY11",
        teacherName: "Ms. Patel",
        periodLabel: "A1",
        percent: 80,
        finalMastery: 6,
        gradeUpdatedLabel: "Nov 29",
        categories: [
          category("A", "Knowledge/Understanding", 6, 80, 20),
          category("C", "Processing/Evaluating", 6, 81, 25),
          category("B", "Inquiring/Design", 5, 71, 20),
          category("D", "Reflecting on the Nature of Science", 6, 90, 20)
        ]
      }),
      demoClass({
        classId: "dp-chemistry",
        className: "DP Chemistry 1",
        classCode: "CHE11",
        teacherName: "Mr. Laurent",
        periodLabel: "A3",
        percent: 63,
        finalMastery: 4,
        gradeUpdatedLabel: "Dec 3",
        categories: [
          category("A", "Knowledge/Understanding", 5, 66, 25),
          category("C", "Processing/Evaluating", 5, 65, 20),
          category("B", "Inquiring/Designing", 4, 60, 20),
          category("D", "Reflecting on the Nature of Science", 4, 63, 20)
        ]
      }),
      demoClass({
        classId: "dp-math",
        className: "DP Math Analysis & Approaches 1",
        classCode: "MAT11",
        teacherName: "Ms. Novak",
        periodLabel: "B3",
        percent: 65,
        finalMastery: 5,
        gradeUpdatedLabel: "Nov 25",
        categories: [
          category("A", "Communication", 4, 47, 15),
          category("C", "Reflection", 4, 57, 10),
          category("D", "Use of mathematics", 5, 71, 30),
          category("B", "Mathematical presentation", 5, 71, 30)
        ]
      }),
      demoClass({
        classId: "dp-spanish",
        className: "DP Spanish LL 1",
        classCode: "SPA11",
        teacherName: "Mr. Silva",
        periodLabel: "A2",
        percent: 63,
        finalMastery: 4,
        gradeUpdatedLabel: "Nov 29",
        categories: [
          category("A", "Conocimiento, comprensión e interpretación", 5, 69, 20),
          category("B", "Análisis y evaluación", 4, 57, 25),
          category("C", "Focalización y organización", 5, 69, 15),
          category("D", "Lenguaje", 4, 61, 25)
        ]
      }),
      demoClass({
        classId: "dp-cas",
        className: "DP CAS 11th Grade",
        classCode: "CAS11",
        teacherName: "Mr. Laurent",
        periodLabel: "",
        percent: null,
        finalMastery: null
      }),
      demoClass({
        classId: "dp-music",
        className: "HS Music 11-12",
        classCode: "MUS11",
        teacherName: "Ms. Brooks",
        periodLabel: "B1",
        percent: 92,
        finalMastery: 6,
        gradeUpdatedLabel: "Dec 1",
        categories: [
          category(null, "Investigating", 7, 100, 25),
          category(null, "Homework", 6, 85, 25),
          category(null, "Exam", 6, 85, 25),
          category(null, "Quiz", 7, 100, 25)
        ]
      })
    ];

    const classSettings = {
      "dp-business": { included: true, program: "dp", level: "HL", credits: 1, countsForDiploma: true },
      "dp-english": { included: true, program: "dp", level: "HL", credits: 1, countsForDiploma: true },
      "dp-physics": { included: true, program: "dp", level: "HL", credits: 1, countsForDiploma: true },
      "dp-chemistry": { included: true, program: "dp", level: "SL", credits: 1, countsForDiploma: true },
      "dp-math": { included: true, program: "dp", level: "SL", credits: 1, countsForDiploma: true },
      "dp-spanish": { included: true, program: "dp", level: "SL", credits: 1, countsForDiploma: true },
      "dp-cas": { included: true, program: "dp", level: "", credits: 1, countsForDiploma: true },
      "dp-music": { included: true, program: "dp", level: "SL", credits: 1, countsForDiploma: false }
    };

    const previousClasses = [
      ["MYP Math 10", 19, "Ms. Novak"],
      ["MYP English 10", 19, "Ms. Adeyemi"],
      ["MYP Science 10", 20, "Mr. Laurent"],
      ["MYP Humanities 10", 17, "Ms. Rivera"],
      ["MYP Español 10", 16, "Mr. Silva"],
      ["MYP Art Foundations 10", 19, "Mr. Dubois"],
      ["MYP Design 10", 21, "Ms. Kim"],
      ["MYP Physical & Health Education 10", 19, "Mr. Costa"]
    ].map(([className, total, teacherName], index) => {
      const criteria = mypCriteriaFromTotal(total);
      return demoClass({
        classId: `myp-${index}`,
        className,
        teacherName,
        yearKey: "2025-2026",
        yearLabel: "2025-2026",
        criteria,
        categories: Object.entries(criteria).map(([letter, score]) => category(letter, `Criterion ${letter}`, score, null, 25)),
        percent: (total / 32) * 100,
        finalMastery: null,
        gradeKey: { name: "MYP Grading Scale", scale: "myp8", boundaries: MYP_BOUNDARIES },
        gradeUpdatedLabel: "Jun 2026"
      });
    });

    const freshmanClasses = previousClasses.map((entry, index) => ({
      ...entry,
      classId: `myp9-${index}`,
      className: entry.className.replace(/\b10\b/g, "9"),
      yearKey: "2024-2025",
      yearLabel: "2024-2025"
    }));

    const enriched = enrichClassList(classes, classSettings, settings);
    const previousEnriched = enrichClassList(previousClasses, {}, { ...settings, track: TRACK.SCHOOL, weightCredits: true });
    const freshmanEnriched = enrichClassList(freshmanClasses, {}, { ...settings, track: TRACK.SCHOOL, weightCredits: true });
    const previousSummary = calculateSummary(previousEnriched, { ...settings, track: TRACK.SCHOOL });
    const freshmanSummary = calculateSummary(freshmanEnriched, { ...settings, track: TRACK.SCHOOL });
    const currentSummary = calculateSummary(enriched, settings);

    const yearSnapshots = {
      "2026-2027": {
        year: { key: "2026-2027", label: "2026-2027" },
        classes: enriched,
        summary: currentSummary,
        syncedAt: new Date(Date.now() - 1000 * 60 * 22).toISOString()
      },
      "2025-2026": {
        year: { key: "2025-2026", label: "2025-2026" },
        classes: previousEnriched,
        summary: previousSummary,
        syncedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString()
      },
      "2024-2025": {
        year: { key: "2024-2025", label: "2024-2025" },
        classes: freshmanEnriched,
        summary: freshmanSummary,
        syncedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 360).toISOString()
      }
    };

    const yearOrder = [
      { key: "2026-2027", label: "2026-2027" },
      { key: "2025-2026", label: "2025-2026" },
      { key: "2024-2025", label: "2024-2025" }
    ];

    return {
      ...DEFAULT_STATE,
      classes: enriched,
      classSettings,
      settings,
      activeYear: { key: "2026-2027", label: "2026-2027" },
      yearSnapshots,
      yearOrder,
      lastSync: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
      status: "online",
      summary: currentSummary,
      creditSummary: calculateCreditSummaryByYears(enriched, yearSnapshots, settings, { key: "2026-2027", label: "2026-2027" }),
      yearComparison: calculateYearComparison(yearSnapshots, yearOrder, { key: "2026-2027", label: "2026-2027" }),
      demo: true
    };
  }

  function mypCriteriaFromTotal(total) {
    const base = Math.floor(total / 4);
    const remainder = total % 4;
    return {
      A: base + (remainder > 0 ? 1 : 0),
      B: base + (remainder > 1 ? 1 : 0),
      C: base + (remainder > 2 ? 1 : 0),
      D: base
    };
  }

  return {
    VERSION,
    TRACK,
    TRACK_LABELS,
    PROGRAM,
    PROGRAM_LABELS,
    CORE_ROLES,
    CREDIT_AREAS,
    CIC_CREDIT_PLAN,
    IB_GROUP_REFERENCE,
    SUBJECT_RULES,
    SCALE,
    LEVELS,
    DP_BOUNDARIES,
    MYP_BOUNDARIES,
    GPA_PRESETS,
    LETTER_BANDS,
    DEFAULT_SETTINGS,
    DEFAULT_STATE,
    isFiniteNumber,
    toNumber,
    toPercent,
    clamp,
    round,
    average,
    weightedAverage,
    sum,
    formatNumber,
    formatPercent,
    formatDelta,
    formatRelativeTime,
    slugify,
    normalizeGradeKey,
    gradeFromPercent,
    mypGradeFromTotal,
    letterForPercent,
    corePoints,
    isSkippedClass,
    detectCoreRole,
    normalizeSubjectText,
    detectLanguage,
    normalizeSubjectAliases,
    classifyCourse,
    detectCreditArea,
    normalizeCreditPlan,
    calculateCreditSummary,
    calculateCreditSummaryByYears,
    inferGradeLevel,
    normalizeCategories,
    normalizeCriteria,
    weightedCategoryPercent,
    weightedCategoryScore,
    mypCriteriaTotal,
    normalizeClassGrade,
    normalizeClassSettingsEntry,
    resolveClassSettings,
    gpaForGrade,
    enrichClass,
    enrichClassList,
    calculateSummary,
    calculateIbSummary,
    selectDiplomaSubjects,
    calculateDiploma,
    mergeYearOrder,
    normalizeYear,
    inferCurrentSchoolYear,
    calculateYearComparison,
    normalizeSettings,
    migratePreferences,
    buildState,
    createDemoState
  };
});
