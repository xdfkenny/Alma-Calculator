const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../shared/model.js");

test("CIC DP percentage boundaries map to the published 1-7 key", () => {
  assert.equal(model.gradeFromPercent(93), 7);
  assert.equal(model.gradeFromPercent(92), 6);
  assert.equal(model.gradeFromPercent(79), 6);
  assert.equal(model.gradeFromPercent(68), 5);
  assert.equal(model.gradeFromPercent(64), 5);
  assert.equal(model.gradeFromPercent(63), 4);
  assert.equal(model.gradeFromPercent(1), 1);
  assert.equal(model.gradeFromPercent(0), 0);
});

test("DP class normalization prefers Alma's current grade and percentage", () => {
  const classGrade = model.normalizeClassGrade({
    classId: "business",
    className: "DP Business Management 11",
    percent: 68,
    finalMastery: 5,
    categories: [
      { letter: "C", name: "Evaluation", score: 7, percent: 95, weight: 20 },
      { letter: "B", name: "Analysis", score: 4, percent: 57, weight: 20 },
      { letter: "A", name: "Knowledge/Understanding", score: 4, percent: 60, weight: 35 }
    ],
    gradeKey: { name: "DP Grading Scale", scale: "ib7", boundaries: model.DP_BOUNDARIES }
  });
  assert.equal(classGrade.program, "dp");
  assert.equal(classGrade.scale, "ib7");
  assert.equal(classGrade.grade, 5);
  assert.equal(classGrade.percent, 68);
  assert.equal(classGrade.criteria.A, 4);
  assert.equal(classGrade.categories.length, 3);
});

test("MYP criteria total converts to the MYP final grade", () => {
  const classGrade = model.normalizeClassGrade({
    classId: "myp-math",
    className: "MYP Math 10",
    criteria: { A: 5, B: 5, C: 5, D: 4 },
    gradeKey: { name: "MYP Grading Scale", scale: "myp8", boundaries: model.MYP_BOUNDARIES }
  });
  assert.equal(classGrade.program, "myp");
  assert.equal(classGrade.mypTotal, 19);
  assert.equal(classGrade.mypGrade, 5);
  assert.equal(classGrade.grade, 5);
});

test("demo state is internally consistent", () => {
  const state = model.createDemoState();
  assert.equal(state.summary.gpa, 3.33);
  assert.equal(state.summary.ib.total, 31);
  assert.equal(state.summary.ib.diploma.status, "eligible");
  assert.equal(state.summary.ib.diploma.hlCount, 3);
  assert.equal(state.summary.ib.diploma.slCount, 3);
  assert.equal(state.classes.filter((entry) => entry.included).length, 7);
  assert.equal(state.yearComparison.previous.gpa, 3.23);
  assert.equal(state.summary.gradeAverage, 5.0);
  assert.equal(state.summary.gradeAverageCount, 7);
  assert.equal(state.summary.gradeAverageEstimate, 5.05);
});

test("The 1-7 grade average averages Alma's official rounded grades", () => {
  assert.equal(model.gradeFromPercent(68), 5);
  assert.equal(model.gradeFromPercent(92), 6);
  const summary = model.calculateSummary([
    { included: true, scale: "percent", percent: 68, credits: 1 },
    { included: true, scale: "percent", percent: 92, credits: 1 }
  ], model.DEFAULT_SETTINGS);
  assert.equal(summary.gradeAverage, 5.5);
  assert.equal(summary.gradeAverageCount, 2);
});

test("Marking an IB-scale course as School keeps its IB grade GPA", () => {
  const classGrade = model.enrichClass(
    {
      classId: "physics",
      className: "DP Physics 1",
      percent: 65,
      finalMastery: 5,
      gradeKey: { scale: "ib7", boundaries: model.DP_BOUNDARIES }
    },
    { program: "school" },
    model.DEFAULT_SETTINGS
  );
  assert.equal(classGrade.program, "school");
  assert.equal(classGrade.scale, model.SCALE.IB7);
  assert.equal(classGrade.grade, 5);
  assert.equal(classGrade.gpa, 3.3);
});

test("A genuine percentage School course still uses letter bands", () => {
  const classGrade = model.enrichClass(
    {
      classId: "robotics",
      className: "Robotics 10",
      percent: 65,
      finalMastery: 65
    },
    { program: "school" },
    model.DEFAULT_SETTINGS
  );
  assert.equal(classGrade.scale, model.SCALE.PERCENT);
  assert.equal(classGrade.letter, "D");
  assert.equal(classGrade.gpa, 1.0);
});

test("The academic track never changes GPA", () => {
  const demo = model.createDemoState();
  const base = {
    classes: demo.classes,
    classSettings: demo.classSettings,
    settings: demo.settings,
    activeYear: demo.activeYear,
    yearSnapshots: demo.yearSnapshots,
    yearOrder: demo.yearOrder
  };
  const states = [model.TRACK.DIPLOMA, model.TRACK.CERTIFICATE, model.TRACK.SCHOOL].map((track) => {
    return model.buildState({ ...base, settings: { ...demo.settings, track } });
  });
  assert.equal(states[0].summary.gpa, 3.33);
  assert.equal(states[1].summary.gpa, states[0].summary.gpa);
  assert.equal(states[2].summary.gpa, states[0].summary.gpa);
  assert.deepEqual(
    states[0].classes.map((entry) => entry.gpa),
    states[2].classes.map((entry) => entry.gpa)
  );
});

test("GPA is credit-weighted when enabled", () => {
  const settings = { ...model.DEFAULT_SETTINGS, weightCredits: true };
  const classes = [
    { included: true, gpa: 4.0, credits: 2, percent: 95 },
    { included: true, gpa: 3.0, credits: 1, percent: 80 }
  ];
  const summary = model.calculateSummary(classes, settings);
  assert.equal(summary.gpa, 3.67);
  assert.equal(summary.gpaUnweighted, 3.5);
});

test("Excluded classes do not affect the summary", () => {
  const classes = [
    { included: true, gpa: 4.0, credits: 1, percent: 95 },
    { included: false, gpa: 1.0, credits: 1, percent: 50 }
  ];
  const summary = model.calculateSummary(classes, model.DEFAULT_SETTINGS);
  assert.equal(summary.includedCount, 1);
  assert.equal(summary.gpa, 4.0);
});

test("Ungraded included courses do not shrink the GPA or credit count", () => {
  const summary = model.calculateSummary([
    { included: true, gpa: 4.0, credits: 1, percent: 95 },
    { included: true, gpa: 3.0, credits: 1, percent: 80 },
    { included: true, gpa: null, credits: 1, percent: null }
  ], model.DEFAULT_SETTINGS);
  assert.equal(summary.selectedCount, 3);
  assert.equal(summary.includedCount, 2);
  assert.equal(summary.credits, 2);
  assert.equal(summary.gpa, 3.5);
});

test("A programme override changes how the same percentage is read", () => {
  const settings = { ...model.DEFAULT_SETTINGS, track: model.TRACK.SCHOOL };
  const asSchool = model.enrichClass(
    { classId: "x", className: "Elective", percent: 85, finalMastery: 85 },
    { program: "school" },
    settings
  );
  const asDp = model.enrichClass(
    { classId: "x", className: "Elective", percent: 85, finalMastery: 85 },
    { program: "dp" },
    settings
  );
  assert.equal(asSchool.scale, model.SCALE.PERCENT);
  assert.equal(asSchool.letter, "B");
  assert.equal(asDp.scale, model.SCALE.IB7);
  assert.equal(asDp.grade, 6);
});

test("A 1-7 override replaces the detected grade and GPA", () => {
  const classGrade = model.enrichClass(
    {
      classId: "x",
      className: "DP Subject",
      percent: 68,
      finalMastery: 5,
      gradeKey: { scale: "ib7", boundaries: model.DP_BOUNDARIES }
    },
    { overrideGrade: 7 },
    model.DEFAULT_SETTINGS
  );
  assert.equal(classGrade.grade, 7);
  assert.equal(classGrade.gpa, 4.0);
});

test("IB core bonus matrix is correct", () => {
  assert.equal(model.corePoints("A", "A").points, 3);
  assert.equal(model.corePoints("B", "C").points, 2);
  assert.equal(model.corePoints("C", "D").points, 0);
  assert.equal(model.corePoints("", "").pending, true);
  assert.equal(model.corePoints("E", "A").hasE, true);
});

test("Diploma status catches an ineligible point total", () => {
  const settings = {
    ...model.DEFAULT_SETTINGS,
    core: { tok: "C", ee: "C", cas: true }
  };
  const classes = ["A", "B", "C", "D", "E", "F"].map((name, index) => ({
    classId: name,
    className: `DP Subject ${name}`,
    included: true,
    program: "dp",
    countsForDiploma: true,
    level: index < 3 ? "HL" : "SL",
    grade: 3,
    credits: 1
  }));
  const diploma = model.calculateDiploma(classes, settings);
  assert.equal(diploma.points, 18);
  assert.equal(diploma.status, "not-eligible");
  assert.equal(diploma.checks.find((check) => check.key === "points").pass, false);
});

test("Diploma selects three HL and three SL when more courses exist", () => {
  const classes = [
    ...["A", "B", "C", "D"].map((name) => ({
      classId: name,
      className: `DP HL ${name}`,
      included: true,
      program: "dp",
      countsForDiploma: true,
      level: "HL",
      grade: 7,
      credits: 1
    })),
    ...["E", "F", "G"].map((name) => ({
      classId: name,
      className: `DP SL ${name}`,
      included: true,
      program: "dp",
      countsForDiploma: true,
      level: "SL",
      grade: 6,
      credits: 1
    }))
  ];
  const selected = model.selectDiplomaSubjects(classes, 6);
  assert.equal(selected.filter((entry) => entry.level === "HL").length, 3);
  assert.equal(selected.filter((entry) => entry.level === "SL").length, 3);
});

test("Preferences migrate from the old exclusion and IB override format", () => {
  const migrated = model.migratePreferences({
    excludedClassIds: ["tok"],
    ibOverrides: { music: true, chemistry: false }
  });
  assert.equal(migrated.classSettings.tok.included, false);
  assert.equal(migrated.classSettings.music.program, "dp");
  assert.equal(migrated.classSettings.chemistry.program, "school");
});

test("Legacy criteria-only class still produces a grade", () => {
  const classGrade = model.normalizeClassGrade({
    classId: "legacy",
    className: "Theory of Knowledge",
    criteria: { A: 5, B: 5, C: 4, D: 5 },
    isIB: true
  });
  assert.equal(classGrade.program, "dp");
  assert.equal(classGrade.score, 4.75);
  assert.equal(classGrade.grade, 5);
});

test("Advisor, homeroom, and study blocks are skipped", () => {
  assert.equal(model.isSkippedClass("Advisor 11"), true);
  assert.equal(model.isSkippedClass("MYP Advisory 10"), true);
  assert.equal(model.isSkippedClass("Indv Study Block"), true);
  assert.equal(model.isSkippedClass("Independent Study"), true);
  assert.equal(model.isSkippedClass("DP CAS 11th Grade"), false);
  assert.equal(model.isSkippedClass("DP Physics 1"), false);

  const state = model.buildState({
    activeYear: { key: "2026-2027", label: "2026-2027" },
    classes: [
      { classId: "adv", className: "Advisor 11", included: true },
      { classId: "study", className: "Indv Study Block", included: true },
      { classId: "eng", className: "DP English B1", percent: 74, finalMastery: 5, terms: ["S1", "S2"] }
    ],
    settings: { creditPlan: { initialized: true } }
  });
  assert.equal(state.classes.length, 1);
  assert.equal(state.skippedCount, 2);
  assert.equal(state.summary.totalCount, 1);
  assert.equal(state.creditSummary.totalEarned, 1);
});

test("Core components are detected from Alma class names", () => {
  assert.equal(model.detectCoreRole("DP CAS 11th Grade"), "cas");
  assert.equal(model.detectCoreRole("Theory of Knowledge 1"), "tok");
  assert.equal(model.detectCoreRole("Extended Essay"), "ee");
  assert.equal(model.detectCoreRole("DP Physics 1"), null);
});

test("DP subjects map through the official IB subject groups", () => {
  const cases = [
    ["DP English B1", "DP", 2, "english"],
    ["DP English A: Language and Literature", "DP", 1, "english"],
    ["DP Spanish LL 1", "DP", 1, "foreignLanguage"],
    ["DP Business Management 11", "DP", 3, "socialStudies"],
    ["DP Physics 1", "DP", 4, "science"],
    ["DP Sports, Exercise and Health Science", "DP", 4, "peHealth"],
    ["DP Math Analysis & Approaches 1", "DP", 5, "math"],
    ["DP Visual Arts", "DP", 6, "arts"],
    ["DP Theory of Knowledge", "DP", 0, "none"]
  ];
  cases.forEach(([name, programme, group, area]) => {
    const classified = model.classifyCourse({ className: name }, [], programme.toLowerCase());
    assert.equal(classified.group, group, name);
    assert.equal(classified.area, area, name);
  });
});

test("MYP subjects map through the MYP subject groups", () => {
  const cases = [
    ["MYP English 10", 1, "english"],
    ["MYP Español 10", 2, "foreignLanguage"],
    ["MYP Humanities 10", 3, "socialStudies"],
    ["MYP Science 10", 4, "science"],
    ["MYP Math 10", 5, "math"],
    ["MYP Art Foundations", 6, "arts"],
    ["MYP Physical & Health Education 10", 7, "peHealth"],
    ["MYP Design 10", 8, "electives"],
    ["MYP Personal Project", 0, "none"]
  ];
  cases.forEach(([name, group, area]) => {
    const classified = model.classifyCourse({ className: name }, [], "myp");
    assert.equal(classified.group, group, name);
    assert.equal(classified.area, area, name);
  });
});

test("Custom keyword rules override the built-in subject taxonomy", () => {
  const aliases = model.normalizeSubjectAliases([{ keyword: "Robotics", area: "science" }]);
  const classified = model.classifyCourse({ className: "Robotics 10" }, aliases, "school");
  assert.equal(classified.area, "science");
  assert.equal(classified.source, "custom");
  assert.equal(classified.matched, "Robotics");
});

test("Course names map to CIC credit areas", () => {
  assert.equal(model.detectCreditArea("DP English B1"), "english");
  assert.equal(model.detectCreditArea("MYP Math 10"), "math");
  assert.equal(model.detectCreditArea("DP Chemistry 1"), "science");
  assert.equal(model.detectCreditArea("DP Spanish LL 1"), "foreignLanguage");
  assert.equal(model.detectCreditArea("DP Business Management 11"), "socialStudies");
  assert.equal(model.detectCreditArea("HS Music 11-12"), "arts");
  assert.equal(model.detectCreditArea("MYP Physical & Health Education 10"), "peHealth");
  assert.equal(model.detectCreditArea("DP CAS 11th Grade"), "none");
});

test("Course credits auto-detect from the subject and semester count", () => {
  const settings = { ...model.DEFAULT_SETTINGS, creditPlan: model.normalizeCreditPlan({ initialized: true }) };
  const fullYear = model.enrichClass(
    { classId: "eng", className: "DP English B1", terms: ["S1", "S2"], percent: 74, finalMastery: 5 },
    { creditArea: "auto", creditsAuto: true },
    settings
  );
  const semester = model.enrichClass(
    { classId: "yb", className: "Yearbook 10", terms: ["S2"], percent: 90, finalMastery: 7 },
    { creditArea: "auto", creditsAuto: true },
    settings
  );
  const manual = model.enrichClass(
    { classId: "art", className: "HS Music 11-12", terms: ["S1", "S2"], percent: 92, finalMastery: 6 },
    { creditArea: "arts", creditsAuto: false, credits: 0.75 },
    settings
  );
  assert.equal(fullYear.creditArea, "english");
  assert.equal(fullYear.creditAreaLabel, "English");
  assert.equal(fullYear.credits, 1);
  assert.equal(fullYear.creditRequired, 4);
  assert.equal(semester.creditArea, "electives");
  assert.equal(semester.credits, 0.5);
  assert.equal(manual.credits, 0.75);
});

test("Graduation credits sum across stored school years", () => {
  const settings = { ...model.DEFAULT_SETTINGS, creditPlan: model.normalizeCreditPlan({ initialized: true }) };
  const current = [{ included: true, creditArea: "english", credits: 1 }];
  const snapshots = {
    "2026-2027": {
      year: { key: "2026-2027", label: "2026-2027" },
      classes: current
    },
    "2025-2026": {
      year: { key: "2025-2026", label: "2025-2026" },
      classes: [
        { included: true, creditArea: "english", credits: 1 },
        { included: true, creditArea: "science", credits: 1 }
      ]
    },
    "2024-2025": {
      year: { key: "2024-2025", label: "2024-2025" },
      classes: [{ included: true, creditArea: "math", credits: 1 }]
    }
  };
  const summary = model.calculateCreditSummaryByYears(
    current,
    snapshots,
    settings,
    { key: "2026-2027", label: "2026-2027" }
  );
  assert.equal(summary.years.length, 3);
  assert.equal(summary.totalEarned, 4);
  assert.equal(summary.rows.find((row) => row.key === "english").earned, 2);
  assert.equal(summary.rows.find((row) => row.key === "english").byYear["2025-2026"], 1);
  assert.equal(summary.rows.find((row) => row.key === "science").earned, 1);
});

test("Only high-school years from Grade 9 upward count toward graduation credits", () => {
  const settings = { ...model.DEFAULT_SETTINGS, creditPlan: model.normalizeCreditPlan({ initialized: true }) };
  const summary = model.calculateCreditSummaryByYears(
    [],
    {
      "2026-2027": {
        year: { key: "2026-2027", label: "2026-2027" },
        classes: [{ className: "DP English 11", included: true, creditArea: "english", credits: 1 }]
      },
      "2023-2024": {
        year: { key: "2023-2024", label: "2023-2024" },
        classes: [{ className: "MYP English 8B", included: true, creditArea: "english", credits: 1 }]
      }
    },
    settings,
    { key: "2026-2027", label: "2026-2027" }
  );
  assert.equal(summary.years.length, 1);
  assert.equal(summary.years[0].gradeLevel, 11);
  assert.equal(summary.excludedYears.length, 1);
  assert.equal(summary.excludedYears[0].gradeLevel, 8);
  assert.equal(summary.totalEarned, 1);
  assert.equal(summary.gradeColumns.length, 4);
  assert.equal(summary.gradeColumns.find((column) => column.gradeLevel === 11).stored, true);
  assert.equal(summary.gradeColumns.find((column) => column.gradeLevel === 12).stored, false);
});

test("The year table keeps the CIC 0.5 / 0.5 semester split", () => {
  const settings = { ...model.DEFAULT_SETTINGS, creditPlan: model.normalizeCreditPlan({ initialized: true }) };
  const summary = model.calculateCreditSummaryByYears(
    [],
    {
      "2026-2027": {
        year: { key: "2026-2027", label: "2026-2027" },
        classes: [{
          className: "DP English 11",
          included: true,
          creditArea: "english",
          credits: 1,
          terms: ["S1", "S2"]
        }]
      }
    },
    settings,
    { key: "2026-2027", label: "2026-2027" }
  );
  const english = summary.rows.find((row) => row.key === "english");
  assert.deepEqual(english.byYearSemesters["2026-2027"], { S1: 0.5, S2: 0.5 });
  assert.equal(summary.gradeColumns.find((column) => column.gradeLevel === 11).totalEarned, 1);
});

test("CIC credit plan totals 24 and the summary uses course credits", () => {
  const plan = model.normalizeCreditPlan({ initialized: true, preset: "cic" });
  assert.equal(model.CREDIT_AREAS.reduce((total, area) => total + plan.requirements[area.key], 0), 24);
  const classes = [
    { included: true, creditArea: "english", credits: 1 },
    { included: true, creditArea: "science", credits: 1 },
    { included: true, creditArea: "science", credits: 1 },
    { included: true, creditArea: "arts", credits: 0.5 },
    { included: false, creditArea: "math", credits: 1 },
    { included: true, creditArea: "none", credits: 1 }
  ];
  const summary = model.calculateCreditSummary(classes, { ...model.DEFAULT_SETTINGS, creditPlan: plan });
  assert.equal(summary.totalEarned, 3.5);
  assert.equal(summary.totalRequired, 24);
  assert.equal(summary.rows.find((row) => row.key === "english").remaining, 3);
  assert.equal(summary.rows.find((row) => row.key === "science").earned, 2);
  assert.equal(summary.unassigned, 1);
});

test("Certificate courses share the IB scale but never count for the diploma", () => {
  const settings = { ...model.DEFAULT_SETTINGS, track: model.TRACK.CERTIFICATE };
  const cert = model.enrichClass(
    {
      classId: "cert",
      className: "DP Spanish LL 1",
      percent: 63,
      finalMastery: 4,
      gradeKey: { scale: "ib7", boundaries: model.DP_BOUNDARIES }
    },
    { program: "certificate", level: "SL" },
    settings
  );
  assert.equal(cert.program, "certificate");
  assert.equal(cert.scale, "ib7");
  assert.equal(cert.countsForDiploma, false);
  assert.equal(cert.grade, 4);

  const summary = model.calculateIbSummary([cert], settings);
  assert.equal(summary.applicable, true);
  assert.equal(summary.total, 4);
  assert.equal(summary.max, 7);
  assert.equal(summary.diploma, null);
});

test("Detected TOK and EE letter grades feed the core projection when manual grades are blank", () => {
  const classes = ["A", "B", "C", "D", "E", "F"].map((name, index) => ({
    classId: name,
    className: `DP Subject ${name}`,
    included: true,
    program: "dp",
    countsForDiploma: true,
    level: index < 3 ? "HL" : "SL",
    grade: 5,
    credits: 1
  }));
  classes.push(
    { classId: "tok", className: "Theory of Knowledge", included: true, program: "dp", coreRole: "tok", letterGrade: "A", credits: 1 },
    { classId: "ee", className: "Extended Essay", included: true, program: "dp", coreRole: "ee", letterGrade: "A", credits: 1 }
  );
  const diploma = model.calculateDiploma(classes, model.DEFAULT_SETTINGS);
  assert.equal(diploma.corePoints, 3);
  assert.equal(diploma.coreDetected.grades.tok, "A");
  assert.equal(diploma.checks.find((check) => check.key === "core").pass, true);
});

test("Disabling TOK and EE removes the core bonus and leaves the check pending", () => {
  const classes = ["A", "B", "C", "D", "E", "F"].map((name, index) => ({
    classId: name,
    className: `DP Subject ${name}`,
    included: true,
    program: "dp",
    countsForDiploma: true,
    level: index < 3 ? "HL" : "SL",
    grade: 5,
    credits: 1
  }));
  const settings = {
    ...model.DEFAULT_SETTINGS,
    core: { tok: "A", ee: "A", cas: true, tokEnabled: false, eeEnabled: true, casEnabled: true }
  };
  const diploma = model.calculateDiploma(classes, settings);
  assert.equal(diploma.corePoints, 0);
  assert.equal(diploma.checks.find((check) => check.key === "core").pending, true);
});

test("Year comparison reports the delta against the previous graded year", () => {
  const comparison = model.calculateYearComparison(
    {
      "2026-2027": { year: { key: "2026-2027", label: "2026-2027" }, summary: { gpa: 3.5 } },
      "2025-2026": { year: { key: "2025-2026", label: "2025-2026" }, summary: { gpa: 3.2 } }
    },
    [
      { key: "2026-2027", label: "2026-2027" },
      { key: "2025-2026", label: "2025-2026" }
    ],
    { key: "2026-2027", label: "2026-2027" }
  );
  assert.equal(comparison.current.gpa, 3.5);
  assert.equal(comparison.previous.gpa, 3.2);
  assert.ok(Math.abs(comparison.gpaDelta - 0.3) < 1e-9);
});
