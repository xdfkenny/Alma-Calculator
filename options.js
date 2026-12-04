const CHROME_AVAILABLE = typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
const Model = window.AlmaModel;

const ICONS = {
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  "eye-off": '<path d="m3 3 18 18"/><path d="M10.6 6.1A10.9 10.9 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.8"/><path d="M6.2 6.2A17.2 17.2 0 0 0 2.5 12S6 18 12 18a10.8 10.8 0 0 0 4.1-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',
  book: '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5v-17Z"/><path d="M5 4.5v17"/><path d="M9 6h6M9 10h5"/>'
};

let previewState = Model.createDemoState();
let previewCredentials = { username: "", password: "" };
let state = CHROME_AVAILABLE ? Model.buildState({}) : previewState;
let credentials = { username: "", password: "" };
const elements = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  hydrateIcons(document);
  populatePresets();
  populateAliasAreas();
  renderIbReference();
  wireEvents();
  loadOptions();
});

function cacheElements() {
  [
    "privacyChip",
    "trackSwitcher",
    "trackNote",
    "gpaPresetSelect",
    "targetGpaInput",
    "weightCreditsInput",
    "credentialsForm",
    "usernameInput",
    "passwordInput",
    "togglePasswordButton",
    "signInButton",
    "clearCredentialsButton",
    "credentialsState",
    "tokEnabledInput",
    "eeEnabledInput",
    "casEnabledInput",
    "tokSelect",
    "eeSelect",
    "casSelect",
    "coreDetected",
    "corePointsBadge",
    "coreExplainer",
    "creditSetupCallout",
    "creditTable",
    "creditYearTable",
    "creditTotalBadge",
    "useCicDefaultsButton",
    "saveCreditPlanButton",
    "resetCreditPlanButton",
    "aliasKeywordInput",
    "aliasAreaSelect",
    "addAliasButton",
    "aliasList",
    "ibReferenceBody",
    "summaryBadge",
    "summaryGpa",
    "summaryGpaSub",
    "summaryAverage",
    "summaryIb",
    "summaryIncluded",
    "summaryBars",
    "summaryNote",
    "exportButton",
    "importButton",
    "importInput",
    "clearGradesButton",
    "resetPreferencesButton",
    "courseList",
    "courseCount",
    "autoMapCreditsButton",
    "notice",
    "emptyCoursesTemplate",
    "openPopupButton"
  ].forEach((id) => {
    elements[id] = document.getElementById(id);
  });
  elements.trackButtons = Array.from(document.querySelectorAll("[data-track]"));
}

function wireEvents() {
  elements.trackSwitcher.addEventListener("click", (event) => {
    const button = event.target.closest("[data-track]");
    if (button) updateSettings({ track: button.dataset.track });
  });

  elements.gpaPresetSelect.addEventListener("change", () => {
    updateSettings({ gpaPreset: elements.gpaPresetSelect.value });
  });

  elements.targetGpaInput.addEventListener("change", () => {
    const value = elements.targetGpaInput.value.trim();
    updateSettings({ targetGpa: value === "" ? null : Number(value) });
  });

  elements.weightCreditsInput.addEventListener("change", () => {
    updateSettings({ weightCredits: elements.weightCreditsInput.checked });
  });

  elements.credentialsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveCredentials(false);
  });
  elements.signInButton.addEventListener("click", () => saveCredentials(true));
  elements.clearCredentialsButton.addEventListener("click", clearCredentials);
  elements.togglePasswordButton.addEventListener("click", togglePasswordVisibility);

  elements.tokSelect.addEventListener("change", () => updateCore({ tok: elements.tokSelect.value }));
  elements.eeSelect.addEventListener("change", () => updateCore({ ee: elements.eeSelect.value }));
  elements.casSelect.addEventListener("change", () => {
    const value = elements.casSelect.value;
    updateCore({ cas: value === "complete" ? true : value === "incomplete" ? false : null });
  });
  elements.tokEnabledInput.addEventListener("change", () => updateCore({ tokEnabled: elements.tokEnabledInput.checked }));
  elements.eeEnabledInput.addEventListener("change", () => updateCore({ eeEnabled: elements.eeEnabledInput.checked }));
  elements.casEnabledInput.addEventListener("change", () => updateCore({ casEnabled: elements.casEnabledInput.checked }));

  elements.useCicDefaultsButton.addEventListener("click", () => saveCreditPlan(Model.CIC_CREDIT_PLAN, "cic"));
  elements.saveCreditPlanButton.addEventListener("click", saveCreditPlanFromTable);
  elements.resetCreditPlanButton.addEventListener("click", () => saveCreditPlan(Model.CIC_CREDIT_PLAN, "cic"));
  elements.addAliasButton.addEventListener("click", addSubjectAlias);
  elements.aliasKeywordInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addSubjectAlias();
    }
  });
  elements.aliasList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-alias]");
    if (button) removeSubjectAlias(button.dataset.removeAlias);
  });

  elements.courseList.addEventListener("change", handleCourseControl);
  elements.autoMapCreditsButton.addEventListener("click", autoMapCredits);

  elements.exportButton.addEventListener("click", exportData);
  elements.importButton.addEventListener("click", () => elements.importInput.click());
  elements.importInput.addEventListener("change", importData);
  elements.clearGradesButton.addEventListener("click", clearGrades);
  elements.resetPreferencesButton.addEventListener("click", resetPreferences);
  elements.openPopupButton.addEventListener("click", openDashboard);

  if (CHROME_AVAILABLE && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === "SYNC_UPDATED") loadOptions();
    });
  }
}

/* ------------------------------------------------------------------ */
/* Load and save                                                      */
/* ------------------------------------------------------------------ */

async function loadOptions() {
  if (CHROME_AVAILABLE) {
    const response = await sendMessage({ type: "GET_STATE" });
    if (response?.ok && response.state) state = response.state;
    const stored = await chrome.storage.local.get(["credentials"]);
    credentials = stored.credentials || { username: "", password: "" };
  } else {
    state = previewState;
    credentials = previewCredentials;
  }

  elements.usernameInput.value = credentials.username || "";
  elements.passwordInput.value = credentials.password || "";
  render();

  if (!state.settings?.creditPlan?.initialized) {
    setTimeout(() => {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      elements.creditSetupCallout.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }, 250);
  }
}

async function updateSettings(patch) {
  const response = await sendMessage({ type: "SET_SETTINGS", settings: patch });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not save settings.", "error");
  else showNotice("Settings saved.", "success");
  render();
}

async function updateCore(core) {
  const response = await sendMessage({ type: "SET_CORE", core });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not save the core grades.", "error");
  else showNotice("Core updated.", "success");
  render();
}

async function saveCredentials(signIn) {
  credentials = {
    username: elements.usernameInput.value.trim(),
    password: elements.passwordInput.value
  };

  if (CHROME_AVAILABLE) {
    await chrome.storage.local.set({ credentials });
  } else {
    previewCredentials = { ...credentials };
  }

  if (!credentials.username || !credentials.password) {
    showNotice("Enter both a username and password.", "warning");
    return;
  }

  state.credentialsSaved = true;
  showNotice("Credentials saved locally.", "success");
  if (signIn) {
    const response = await sendMessage({ type: "START_LOGIN" });
    if (response?.state) state = response.state;
    if (!response?.ok) showNotice(response?.error || "Could not sign in to Alma.", "error");
    else showNotice("Signed in to Alma.", "success");
  }
  render();
}

async function clearCredentials() {
  credentials = { username: "", password: "" };
  elements.usernameInput.value = "";
  elements.passwordInput.value = "";

  if (CHROME_AVAILABLE) {
    await chrome.storage.local.set({ credentials });
  } else {
    previewCredentials = { username: "", password: "" };
  }
  state.credentialsSaved = false;
  showNotice("Credentials cleared.", "success");
  render();
}

function togglePasswordVisibility() {
  const isPassword = elements.passwordInput.type === "password";
  elements.passwordInput.type = isPassword ? "text" : "password";
  elements.togglePasswordButton.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
  elements.togglePasswordButton.title = isPassword ? "Hide password" : "Show password";
  const icon = elements.togglePasswordButton.querySelector("[data-icon]");
  if (icon) {
    icon.dataset.icon = isPassword ? "eye-off" : "eye";
    icon.dataset.hydrated = "";
    icon.innerHTML = "";
    hydrateIcons(elements.togglePasswordButton);
  }
}

async function handleCourseControl(event) {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const classId = control.dataset.classId;
  if (!classId) return;

  let patch = null;
  switch (control.dataset.action) {
    case "include":
      patch = { included: control.checked };
      break;
    case "program":
      patch = { program: control.value };
      break;
    case "level":
      patch = { level: control.value };
      break;
    case "credits":
      patch = { credits: Number(control.value) || 1 };
      break;
    case "creditsAuto": {
      const creditsInput = control.closest(".course-row")?.querySelector('input[data-action="credits"]');
      patch = control.checked
        ? { creditsAuto: true }
        : { creditsAuto: false, credits: Number(creditsInput?.value) || 1 };
      break;
    }
    case "creditArea":
      patch = { creditArea: control.value };
      break;
    case "diploma":
      patch = { countsForDiploma: control.checked };
      break;
    case "grade":
      patch = { overrideGrade: control.value === "" ? null : Number(control.value) };
      break;
    default:
      return;
  }

  const response = await sendMessage({
    type: "SET_CLASS_SETTINGS",
    classId,
    settings: patch
  });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not update that course.", "error");
  else showNotice("Course rule saved.", "success");
  render();
}

/* ------------------------------------------------------------------ */
/* Rendering                                                          */
/* ------------------------------------------------------------------ */

function render() {
  renderProfile();
  renderCore();
  renderSummary();
  renderCreditPlan();
  renderCourses();
  renderAliases();
}

function populatePresets() {
  elements.gpaPresetSelect.innerHTML = "";
  Object.entries(Model.GPA_PRESETS).forEach(([key, preset]) => {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = preset.label;
    elements.gpaPresetSelect.append(option);
  });
}

function populateAliasAreas() {
  elements.aliasAreaSelect.innerHTML = "";
  Model.CREDIT_AREAS.forEach((area) => {
    const option = document.createElement("option");
    option.value = area.key;
    option.textContent = area.label;
    elements.aliasAreaSelect.append(option);
  });
  const none = document.createElement("option");
  none.value = "none";
  none.textContent = "Not counted";
  elements.aliasAreaSelect.append(none);
}

function renderIbReference() {
  elements.ibReferenceBody.innerHTML = "";
  Model.IB_GROUP_REFERENCE.forEach((group) => {
    const item = document.createElement("div");
    item.className = "ib-group";
    const title = document.createElement("strong");
    const groupName = group.group > 0 ? `${group.programme} Group ${group.group} · ${group.label}` : `${group.programme} · ${group.label}`;
    title.textContent = groupName;
    const examples = document.createElement("span");
    examples.textContent = group.examples;
    item.append(title, examples);
    elements.ibReferenceBody.append(item);
  });
}

function renderAliases() {
  const aliases = state.settings?.subjectAliases || [];
  elements.aliasList.innerHTML = "";
  aliases.forEach((alias) => {
    const row = document.createElement("div");
    row.className = "alias-row";
    const keyword = document.createElement("span");
    keyword.className = "alias-keyword";
    keyword.textContent = alias.keyword;
    const area = document.createElement("span");
    area.className = "alias-area";
    area.textContent = alias.area === "none"
      ? "Not counted"
      : Model.CREDIT_AREAS.find((candidate) => candidate.key === alias.area)?.label || alias.area;
    const remove = document.createElement("button");
    remove.className = "alias-remove";
    remove.type = "button";
    remove.dataset.removeAlias = alias.keyword;
    remove.textContent = "Remove";
    row.append(keyword, area, remove);
    elements.aliasList.append(row);
  });
}

async function addSubjectAlias() {
  const keyword = elements.aliasKeywordInput.value.trim();
  const area = elements.aliasAreaSelect.value;
  if (!keyword || !area) {
    showNotice("Enter a keyword and choose a credit area.", "warning");
    return;
  }
  const aliases = Model.normalizeSubjectAliases([...(state.settings?.subjectAliases || []), { keyword, area }]);
  const response = await sendMessage({ type: "SET_SETTINGS", settings: { subjectAliases: aliases } });
  if (response?.state) state = response.state;
  if (!response?.ok) {
    showNotice(response?.error || "Could not save that rule.", "error");
    return;
  }
  elements.aliasKeywordInput.value = "";
  showNotice(`Custom rule added for “${keyword}”.`, "success");
  render();
}

async function removeSubjectAlias(keyword) {
  const aliases = (state.settings?.subjectAliases || []).filter((alias) => alias.keyword !== keyword);
  const response = await sendMessage({ type: "SET_SETTINGS", settings: { subjectAliases: aliases } });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not remove that rule.", "error");
  else showNotice("Custom rule removed.", "success");
  render();
}

function renderProfile() {
  const settings = state.settings || Model.DEFAULT_SETTINGS;
  elements.trackButtons.forEach((button) => {
    const isActive = button.dataset.track === settings.track;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-checked", String(isActive));
  });
  elements.trackNote.textContent = Model.TRACK_LABELS[settings.track] || "Full IB Diploma";
  elements.gpaPresetSelect.value = settings.gpaPreset || "ib-standard";
  elements.targetGpaInput.value = Model.isFiniteNumber(settings.targetGpa) ? settings.targetGpa.toFixed(2) : "";
  elements.weightCreditsInput.checked = settings.weightCredits !== false;
  elements.credentialsState.textContent = state.credentialsSaved || credentials.username ? "Saved locally" : "Not saved";
}

function renderCore() {
  const settings = state.settings || Model.DEFAULT_SETTINGS;
  const core = settings.core || {};
  const tokEnabled = core.tokEnabled !== false;
  const eeEnabled = core.eeEnabled !== false;
  const casEnabled = core.casEnabled !== false;
  const detected = state.summary?.ib?.coreDetected || {};
  const detectedGrades = detected.grades || {};
  elements.tokEnabledInput.checked = tokEnabled;
  elements.eeEnabledInput.checked = eeEnabled;
  elements.casEnabledInput.checked = casEnabled;
  elements.tokSelect.value = core.tok || detectedGrades.tok || "";
  elements.eeSelect.value = core.ee || detectedGrades.ee || "";
  elements.casSelect.value = core.cas === true ? "complete" : core.cas === false ? "incomplete" : "";
  elements.tokSelect.disabled = !tokEnabled;
  elements.eeSelect.disabled = !eeEnabled;
  elements.casSelect.disabled = !casEnabled;

  const detectedLabels = [
    detected.tok ? `TOK${detectedGrades.tok ? ` (${detectedGrades.tok})` : ""}` : null,
    detected.ee ? `EE${detectedGrades.ee ? ` (${detectedGrades.ee})` : ""}` : null,
    detected.cas ? "CAS" : null
  ].filter(Boolean);
  elements.coreDetected.textContent = detectedLabels.length
    ? `Detected on the Alma schedule: ${detectedLabels.join(", ")}.`
    : "No TOK, EE, or CAS class found on the Alma schedule yet.";

  const effectiveTok = core.tok || detectedGrades.tok || "";
  const effectiveEe = core.ee || detectedGrades.ee || "";
  const points = tokEnabled && eeEnabled
    ? Model.corePoints(effectiveTok, effectiveEe)
    : { points: 0, pending: true, hasE: false };
  elements.corePointsBadge.textContent = !tokEnabled || !eeEnabled
    ? "Optional"
    : points.pending
      ? "Not set"
      : `${points.points} bonus`;

  if (!tokEnabled || !eeEnabled) {
    elements.coreExplainer.textContent = "One or more core components are toggled off. Turn them on if they belong to your programme.";
  } else if (points.pending) {
    elements.coreExplainer.textContent = "Set both TOK and EE to calculate the core bonus.";
  } else if (points.hasE) {
    elements.coreExplainer.textContent = "A grade E in TOK or EE removes the core bonus and fails a diploma condition.";
  } else {
    elements.coreExplainer.textContent = `TOK ${effectiveTok} + EE ${effectiveEe} = ${points.points} bonus point${points.points === 1 ? "" : "s"}. ${core.cas === true ? "CAS is complete." : core.cas === false ? "CAS is marked incomplete." : "CAS is not set yet."}`;
  }

  if (settings.track === Model.TRACK.CERTIFICATE) {
    elements.coreExplainer.textContent += " Certificate candidates do not receive core bonus points, but the toggles still record what you are taking.";
  }
}

function renderSummary() {
  const summary = state.summary || {};
  const settings = state.settings || Model.DEFAULT_SETTINGS;
  const ib = summary.ib || {};
  const diploma = ib.diploma;

  elements.summaryBadge.className = `badge ${
    settings.track === Model.TRACK.SCHOOL || settings.track === Model.TRACK.CERTIFICATE
      ? "on-track"
      : diploma?.status || "incomplete"
  }`;
  elements.summaryBadge.textContent = settings.track === Model.TRACK.SCHOOL
    ? "School track"
    : settings.track === Model.TRACK.CERTIFICATE
      ? "Certificate"
      : diplomaStatusLabel(diploma?.status);

  elements.summaryGpa.textContent = Model.formatNumber(summary.gpa, 2);
  elements.summaryGpaSub.textContent = settings.weightCredits !== false
    ? `of 4.0 · ${Model.formatNumber(summary.credits, 1)} credits`
    : "of 4.0 · equal weights";
  elements.summaryAverage.textContent = Model.formatPercent(summary.averagePercent, 0);
  elements.summaryIb.textContent = settings.track !== Model.TRACK.SCHOOL && ib.applicable ? String(ib.total ?? 0) : "—";
  elements.summaryIncluded.textContent = `${summary.includedCount ?? 0}/${summary.totalCount ?? 0}`;

  elements.summaryBars.innerHTML = "";
  const bars = [
    ["GPA", Model.isFiniteNumber(summary.gpa) ? (summary.gpa / 4) * 100 : 0, Model.formatNumber(summary.gpa, 2)],
    ["Average", summary.averagePercent || 0, Model.formatPercent(summary.averagePercent, 0)],
    [
      settings.track === Model.TRACK.SCHOOL ? "DP courses" : "IB points",
      settings.track !== Model.TRACK.SCHOOL && ib.max ? ((ib.total || 0) / ib.max) * 100 : 0,
      settings.track !== Model.TRACK.SCHOOL && ib.applicable ? `${ib.total ?? 0}/${ib.max}` : "—"
    ]
  ];
  bars.forEach(([label, percent, value]) => {
    const row = document.createElement("div");
    row.className = "summary-bar-row";
    const name = document.createElement("span");
    name.textContent = label;
    const track = document.createElement("div");
    track.className = "summary-bar-track";
    const fill = document.createElement("span");
    fill.className = "summary-bar-fill";
    fill.style.width = `${Model.clamp(percent, 0, 100)}%`;
    track.append(fill);
    const strong = document.createElement("strong");
    strong.textContent = value;
    row.append(name, track, strong);
    elements.summaryBars.append(row);
  });

  const creditSummary = state.creditSummary;
  const creditText = creditSummary
    ? `${formatCredit(creditSummary.totalEarned)}/${formatCredit(creditSummary.totalRequired)} graduation credits`
    : null;
  elements.summaryNote.textContent = summary.includedCount
    ? `${summary.includedCount} included · ${summary.gpaUnweighted != null ? `unweighted ${Model.formatNumber(summary.gpaUnweighted, 2)} GPA` : "no GPA yet"} · ${summary.ibCount || 0} IB / ${summary.mypCount || 0} MYP${creditText ? ` · ${creditText}` : ""}`
    : "Sync grades in the dashboard to see a projection.";
}

function renderCreditPlan() {
  const settings = state.settings || Model.DEFAULT_SETTINGS;
  const plan = Model.normalizeCreditPlan(settings.creditPlan);
  const summary = state.creditSummary || Model.calculateCreditSummaryByYears(
    state.classes || [],
    state.yearSnapshots || {},
    settings,
    state.activeYear
  );
  const table = elements.creditTable;
  table.innerHTML = "";
  elements.creditYearTable.innerHTML = "";

  elements.creditSetupCallout.classList.toggle("hidden", plan.initialized);
  elements.creditTotalBadge.textContent = `${formatCredit(summary.totalEarned)} / ${formatCredit(summary.totalRequired)} credits · Grade 9–12`;

  ["Subject area", "Required", "Earned · all years", "Progress"].forEach((label) => {
    const head = document.createElement("div");
    head.className = "credit-table-head";
    head.textContent = label;
    table.append(head);
  });

  summary.rows.forEach((row) => {
    const name = document.createElement("div");
    name.className = "credit-area-name";
    const strong = document.createElement("span");
    strong.textContent = row.label;
    const small = document.createElement("small");
    small.textContent = `${row.courseCount} course${row.courseCount === 1 ? "" : "s"} mapped`;
    name.append(strong, small);

    const input = document.createElement("input");
    input.className = "credit-input";
    input.type = "number";
    input.min = "0";
    input.step = "0.5";
    input.value = String(row.required);
    input.dataset.creditArea = row.key;
    input.setAttribute("aria-label", `${row.label} required credits`);

    const earned = document.createElement("span");
    earned.className = "credit-earned";
    earned.textContent = `${formatCredit(row.earned)} / ${formatCredit(row.required)}`;

    const progress = document.createElement("div");
    progress.className = "credit-progress";
    const track = document.createElement("div");
    track.className = "credit-progress-track";
    const fill = document.createElement("span");
    fill.className = "credit-progress-fill";
    fill.style.width = `${Model.clamp(row.percent, 0, 100)}%`;
    track.append(fill);
    const label = document.createElement("span");
    label.className = "credit-progress-label";
    label.textContent = row.remaining > 0 ? `${formatCredit(row.remaining)} to go` : "Complete";
    progress.append(track, label);

    table.append(name, input, earned, progress);
  });

  if (summary.unassigned) {
    const note = document.createElement("div");
    note.className = "credit-area-name";
    note.style.gridColumn = "1 / -1";
    note.innerHTML = `<small>${summary.unassigned} included course${summary.unassigned === 1 ? "" : "s"} are assigned to <strong>Not counted</strong>. Change their credit area in the course rules below.</small>`;
    table.append(note);
  }

  const years = summary.years || [];
  const columns = summary.gradeColumns || [9, 10, 11, 12].map((grade) => ({
    gradeLevel: grade,
    key: years.find((year) => year.gradeLevel === grade)?.key || `grade-${grade}`,
    label: years.find((year) => year.gradeLevel === grade)?.label || "",
    stored: years.some((year) => year.gradeLevel === grade),
    totalEarned: years.find((year) => year.gradeLevel === grade)?.totalEarned || 0
  }));
  const yearTable = elements.creditYearTable;
  yearTable.style.setProperty(
    "--credit-year-columns",
    `minmax(140px, 1.4fr) 70px ${columns.map(() => "minmax(62px, 0.8fr)").join(" ")} 78px`
  );

  ["Subject area", "Required"].forEach((label) => {
    const head = document.createElement("div");
    head.className = "credit-year-head";
    head.textContent = label;
    yearTable.append(head);
  });
  columns.forEach((column) => {
    const head = document.createElement("div");
    head.className = "credit-year-head";
    head.textContent = `Grade ${column.gradeLevel}`;
    const sub = document.createElement("small");
    sub.textContent = column.label || (column.stored ? "" : "Not stored");
    head.append(sub);
    yearTable.append(head);
  });
  const totalHead = document.createElement("div");
  totalHead.className = "credit-year-head";
  totalHead.textContent = "Total";
  yearTable.append(totalHead);

  summary.rows.forEach((row) => {
    const name = document.createElement("div");
    name.className = "credit-year-area";
    name.textContent = row.label;
    yearTable.append(name);

    const required = document.createElement("div");
    required.className = "credit-year-cell";
    required.textContent = formatCredit(row.required);
    yearTable.append(required);

    columns.forEach((column) => {
      const cell = document.createElement("div");
      cell.className = "credit-year-cell";
      const value = row.byYear?.[column.key] || 0;
      const semesters = row.byYearSemesters?.[column.key] || {};
      const s1 = semesters.S1;
      const s2 = semesters.S2;
      if (value <= 0) {
        cell.textContent = "—";
      } else if (Model.isFiniteNumber(s1) && Model.isFiniteNumber(s2)) {
        cell.textContent = `${formatCredit(s1)} / ${formatCredit(s2)}`;
      } else if (Model.isFiniteNumber(s1)) {
        cell.textContent = formatCredit(s1);
      } else if (Model.isFiniteNumber(s2)) {
        cell.textContent = formatCredit(s2);
      } else {
        cell.textContent = formatCredit(value);
      }
      yearTable.append(cell);
    });

    const total = document.createElement("div");
    total.className = "credit-year-total";
    total.textContent = formatCredit(row.earned);
    yearTable.append(total);
  });

  const totalName = document.createElement("div");
  totalName.className = "credit-year-area credit-year-grand";
  totalName.textContent = "Total";
  yearTable.append(totalName);

  const totalRequired = document.createElement("div");
  totalRequired.className = "credit-year-cell credit-year-grand";
  totalRequired.textContent = formatCredit(summary.totalRequired);
  yearTable.append(totalRequired);

  columns.forEach((column) => {
    const cell = document.createElement("div");
    cell.className = "credit-year-cell credit-year-grand";
    cell.textContent = formatCredit(column.totalEarned);
    yearTable.append(cell);
  });

  const grandTotal = document.createElement("div");
  grandTotal.className = "credit-year-total credit-year-grand";
  grandTotal.textContent = formatCredit(summary.totalEarned);
  yearTable.append(grandTotal);

  const note = document.createElement("p");
  note.className = "credit-year-note";
  const excludedYears = summary.excludedYears || [];
  const missingGrades = columns.filter((column) => !column.stored && column.gradeLevel !== 12).map((column) => `Grade ${column.gradeLevel}`);
  const baseNote = "Credits are summed across Grade 9–12. Each course contributes its own semester credit to its grade. Grade 12 shows 0 until that year is stored.";
  const missingNote = missingGrades.length ? ` No stored snapshot for ${missingGrades.join(", ")}.` : "";
  const excludedNote = excludedYears.length
    ? ` ${excludedYears.map((year) => `${year.label} (Grade ${year.gradeLevel})`).join(", ")} ${excludedYears.length === 1 ? "is" : "are"} not counted toward high-school credits.`
    : "";
  note.textContent = baseNote + missingNote + excludedNote;
  yearTable.append(note);
}

async function autoMapCredits() {
  const response = await sendMessage({ type: "AUTO_MAP_CREDITS" });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not auto-map credits.", "error");
  else showNotice("Course areas and credits re-detected from Alma.", "success");
  render();
}

async function saveCreditPlan(plan, preset = "cic") {
  const requirements = {};
  Model.CREDIT_AREAS.forEach((area) => {
    const value = Model.toNumber(plan?.requirements?.[area.key]);
    requirements[area.key] = Model.isFiniteNumber(value) && value >= 0 ? value : area.required;
  });
  const creditPlan = {
    initialized: true,
    preset,
    requirements
  };
  const response = await sendMessage({ type: "SET_SETTINGS", settings: { creditPlan } });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not save the credit plan.", "error");
  else showNotice(preset === "cic" ? "CIC credit plan applied." : "Credit plan saved.", "success");
  render();
}

async function saveCreditPlanFromTable() {
  const requirements = {};
  elements.creditTable.querySelectorAll("[data-credit-area]").forEach((input) => {
    const key = input.dataset.creditArea;
    const value = Model.toNumber(input.value);
    requirements[key] = Model.isFiniteNumber(value) && value >= 0 ? value : 0;
  });
  await saveCreditPlan({ requirements }, "custom");
}

function renderCourses() {
  const classes = state.classes || [];
  const skipped = state.skippedCount || 0;
  elements.courseCount.textContent = `${classes.length} ${classes.length === 1 ? "class" : "classes"}${skipped ? ` · ${skipped} skipped` : ""}`;
  elements.courseList.innerHTML = "";

  if (!classes.length) {
    const fragment = elements.emptyCoursesTemplate.content.cloneNode(true);
    elements.courseList.append(fragment);
    hydrateIcons(elements.courseList);
    return;
  }

  classes.forEach((classGrade) => {
    elements.courseList.append(buildCourseRow(classGrade));
  });
}

function buildCourseRow(classGrade) {
  const row = document.createElement("article");
  row.className = `course-row ${classGrade.included ? "" : "excluded"}`;

  const grade = document.createElement("div");
  grade.className = `course-grade ${gradeTone(classGrade)} ${classGrade.program === "school" && classGrade.letter ? "letter" : ""}`;
  grade.textContent = shortGrade(classGrade);

  const main = document.createElement("div");
  main.className = "course-main";
  const title = document.createElement("h3");
  title.className = "course-title";
  title.textContent = classGrade.className;
  const sub = document.createElement("p");
  sub.className = "course-sub";
  sub.textContent = [classGrade.teacherName, classGrade.periodLabel, classGrade.classCode].filter(Boolean).join(" · ") || "Alma course";
  const meta = document.createElement("div");
  meta.className = "course-meta";
  meta.append(pill(classGrade.programLabel, `program ${programClass(classGrade.program)}`));
  meta.append(pill(classGrade.gradeLabel, "score"));
  if (!classGrade.coreRole && ["DP", "MYP", "CUSTOM"].includes(classGrade.ibProgramme) && classGrade.ibGroupShort) {
    const groupPill = pill(classGrade.ibGroupShort, "level");
    groupPill.title = classGrade.ibGroupLabel || "";
    meta.append(groupPill);
  }
  if (classGrade.coreRole) meta.append(pill(`Core · ${classGrade.coreRole.toUpperCase()}`, "level"));
  if (classGrade.level) meta.append(pill(classGrade.level, "level"));
  meta.append(pill(
    classGrade.creditArea === "none"
      ? "No grad credit"
      : `${classGrade.creditAreaLabel}${classGrade.creditRequired ? ` · ${formatCredit(classGrade.creditRequired)} req` : ""}`,
    "soft"
  ));
  if (!classGrade.included) meta.append(pill("Excluded", ""));
  main.append(title, sub, meta);

  const controls = document.createElement("div");
  controls.className = "course-controls";

  const creditAreaOptions = [
    ["auto", classGrade.creditArea === "none" ? "Auto · Not counted" : `Auto · ${classGrade.creditAreaLabel}`],
    ...Model.CREDIT_AREAS.map((area) => [area.key, area.label]),
    ["none", "Not counted"]
  ];
  const creditsField = courseNumber("Credits", "credits", classGrade.classId, classGrade.credits, 0.25, 5, 0.25);
  const creditsInput = creditsField.querySelector("input");
  if (creditsInput) {
    creditsInput.title = classGrade.creditsAuto
      ? `Auto: ${(classGrade.terms || []).length || 2} semester(s) × ${classGrade.creditPerSemester} = ${formatCredit(classGrade.credits)}`
      : "Manual credit value";
  }
  const creditAreaField = courseSelect("Credit area", "creditArea", classGrade.classId, classGrade.creditAreaSetting || "auto", creditAreaOptions);
  creditAreaField.classList.add("course-field-wide");

  controls.append(
    courseSelect("Program", "program", classGrade.classId, classGrade.programSetting || "auto", [
      ["auto", "Auto"],
      ["dp", "IB DP"],
      ["certificate", "IB Certificate"],
      ["myp", "MYP"],
      ["school", "School"]
    ]),
    courseSelect("Level", "level", classGrade.classId, classGrade.level || "", [
      ["", "—"],
      ["HL", "HL"],
      ["SL", "SL"]
    ]),
    creditsField,
    courseNumber("Override 1–7", "grade", classGrade.classId, classGrade.overrideGrade ?? "", 0, 7, 1),
    creditAreaField
  );

  const toggles = document.createElement("div");
  toggles.className = "course-toggles";
  const diplomaCheck = courseCheck(
    "Counts for diploma",
    "diploma",
    classGrade.classId,
    classGrade.coreRole ? false : classGrade.countsForDiploma
  );
  if (classGrade.program !== "dp" || classGrade.coreRole) {
    const input = diplomaCheck.querySelector("input");
    if (input) input.disabled = true;
  }
  toggles.append(
    courseCheck("Include in GPA", "include", classGrade.classId, classGrade.included),
    diplomaCheck,
    courseCheck("Auto credits", "creditsAuto", classGrade.classId, classGrade.creditsAuto)
  );
  controls.append(toggles);

  row.append(grade, main, controls);
  return row;
}

function courseSelect(labelText, action, classId, value, options) {
  const label = document.createElement("label");
  label.className = "course-field";
  const span = document.createElement("span");
  span.textContent = labelText;
  const select = document.createElement("select");
  select.dataset.action = action;
  select.dataset.classId = classId;
  options.forEach(([optionValue, optionLabel]) => {
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionLabel;
    option.selected = String(value) === String(optionValue);
    select.append(option);
  });
  label.append(span, select);
  return label;
}

function courseNumber(labelText, action, classId, value, min, max, step) {
  const label = document.createElement("label");
  label.className = "course-field";
  const span = document.createElement("span");
  span.textContent = labelText;
  const input = document.createElement("input");
  input.type = "number";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = value === null || value === undefined ? "" : String(value);
  input.placeholder = "Auto";
  input.dataset.action = action;
  input.dataset.classId = classId;
  label.append(span, input);
  return label;
}

function courseCheck(labelText, action, classId, checked) {
  const label = document.createElement("label");
  label.className = "course-toggle";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(checked);
  input.dataset.action = action;
  input.dataset.classId = classId;
  const span = document.createElement("span");
  span.textContent = labelText;
  label.append(input, span);
  return label;
}

/* ------------------------------------------------------------------ */
/* Data actions                                                       */
/* ------------------------------------------------------------------ */

async function exportData() {
  const response = await sendMessage({ type: "EXPORT_DATA" });
  const data = response?.data || {
    version: Model.VERSION,
    exportedAt: new Date().toISOString(),
    classes: state.classes,
    yearSnapshots: state.yearSnapshots,
    settings: state.settings,
    classSettings: state.classSettings
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `alma-gradebook-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  showNotice("Export downloaded.", "success");
}

async function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const response = await sendMessage({ type: "IMPORT_DATA", data });
    if (response?.state) state = response.state;
    if (!response?.ok) throw new Error(response?.error || "The import failed.");
    showNotice("Snapshot imported.", "success");
    render();
  } catch (error) {
    showNotice(error?.message || "That file could not be imported.", "error");
  } finally {
    elements.importInput.value = "";
  }
}

async function clearGrades() {
  if (!window.confirm("Clear all cached grades and school-year snapshots? Your settings and credentials stay.")) return;
  const response = await sendMessage({ type: "CLEAR_GRADES" });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not clear grades.", "error");
  else showNotice("Cached grades cleared.", "success");
  render();
}

async function resetPreferences() {
  if (!window.confirm("Reset every course rule, override, and exclusion?")) return;
  const response = await sendMessage({ type: "RESET_CLASS_SETTINGS" });
  if (response?.state) state = response.state;
  if (!response?.ok) showNotice(response?.error || "Could not reset preferences.", "error");
  else showNotice("Course preferences reset.", "success");
  render();
}

function openDashboard() {
  if (typeof chrome !== "undefined" && chrome.tabs?.create && chrome.runtime?.getURL) {
    chrome.tabs.create({ url: chrome.runtime.getURL("popup.html") });
    return;
  }
  window.open("popup.html", "_blank", "noopener");
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function pill(text, classes = "") {
  const element = document.createElement("span");
  element.className = `pill ${classes}`.trim();
  element.textContent = text;
  return element;
}

function shortGrade(classGrade) {
  if (classGrade.coreRole && classGrade.letterGrade) return classGrade.letterGrade;
  if (classGrade.program === "myp" || classGrade.program === "dp" || classGrade.program === "certificate") {
    return Model.isFiniteNumber(classGrade.grade) ? String(classGrade.grade) : "—";
  }
  if (classGrade.letter) return classGrade.letter;
  return Model.isFiniteNumber(classGrade.percent) ? `${Math.round(classGrade.percent)}` : "—";
}

function gradeTone(classGrade) {
  if (!Model.isFiniteNumber(classGrade.gpa)) return "";
  if (classGrade.gpa >= 3.7) return "excellent";
  if (classGrade.gpa < 3.0) return "low";
  return "";
}

function programClass(program) {
  if (program === "myp") return "myp";
  if (program === "school") return "school";
  if (program === "certificate") return "certificate";
  return "";
}

function formatCredit(value) {
  if (!Model.isFiniteNumber(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function diplomaStatusLabel(status) {
  const labels = {
    eligible: "Eligible",
    "on-track": "On track",
    "at-risk": "At risk",
    "not-eligible": "Not eligible",
    incomplete: "Incomplete"
  };
  return labels[status] || "Incomplete";
}

function showNotice(message, tone = "success") {
  elements.notice.textContent = message;
  elements.notice.className = `notice ${tone}`;
  clearTimeout(showNotice.timer);
  showNotice.timer = setTimeout(() => {
    elements.notice.classList.add("hidden");
  }, 3600);
}

function hydrateIcons(root) {
  root.querySelectorAll("[data-icon]").forEach((node) => {
    if (node.dataset.hydrated === "true") return;
    const name = node.dataset.icon;
    const svg = ICONS[name];
    if (!svg) return;
    node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg>`;
    node.dataset.hydrated = "true";
  });
}

async function sendMessage(message) {
  if (!CHROME_AVAILABLE) return handlePreviewMessage(message);
  try {
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    return { ok: false, error: error?.message || "The background service is unavailable." };
  }
}

async function handlePreviewMessage(message) {
  await delay(100);

  switch (message.type) {
    case "GET_STATE":
      return { ok: true, state: previewState };
    case "SET_SETTINGS":
      previewState = {
        ...previewState,
        settings: { ...previewState.settings, ...(message.settings || message.patch || {}) }
      };
      rebuildPreview();
      return { ok: true, state: previewState };
    case "SET_CORE":
      previewState = {
        ...previewState,
        settings: {
          ...previewState.settings,
          core: { ...previewState.settings.core, ...(message.core || {}) }
        }
      };
      rebuildPreview();
      return { ok: true, state: previewState };
    case "SET_CLASS_SETTINGS": {
      const classSettings = {
        ...previewState.classSettings,
        [message.classId]: {
          ...(previewState.classSettings?.[message.classId] || {}),
          ...(message.settings || message.patch || {})
        }
      };
      previewState = { ...previewState, classSettings };
      rebuildPreview();
      return { ok: true, state: previewState };
    }
    case "AUTO_MAP_CREDITS": {
      const classSettings = { ...(previewState.classSettings || {}) };
      (previewState.classes || []).forEach((entry) => {
        classSettings[entry.classId] = {
          ...(classSettings[entry.classId] || {}),
          creditArea: "auto",
          creditsAuto: true
        };
      });
      previewState = { ...previewState, classSettings };
      rebuildPreview();
      return { ok: true, state: previewState };
    }
    case "START_LOGIN":
      previewState = { ...previewState, status: "online", lastSync: new Date().toISOString() };
      return { ok: true, state: previewState };
    case "EXPORT_DATA":
      return {
        ok: true,
        data: {
          version: Model.VERSION,
          exportedAt: new Date().toISOString(),
          classes: previewState.classes,
          yearSnapshots: previewState.yearSnapshots,
          settings: previewState.settings,
          classSettings: previewState.classSettings
        }
      };
    case "IMPORT_DATA":
      previewState = Model.buildState({
        classes: message.data.classes || [],
        yearSnapshots: message.data.yearSnapshots || {},
        yearOrder: message.data.yearOrder || [],
        settings: message.data.settings || {},
        classSettings: message.data.classSettings || {},
        activeYear: message.data.activeYear || null,
        lastSync: message.data.lastSync || null,
        status: "online"
      });
      return { ok: true, state: previewState };
    case "CLEAR_GRADES":
      previewState = Model.buildState({ settings: previewState.settings, classSettings: previewState.classSettings, status: "idle" });
      return { ok: true, state: previewState };
    case "RESET_CLASS_SETTINGS":
      previewState = { ...previewState, classSettings: {} };
      rebuildPreview();
      return { ok: true, state: previewState };
    default:
      return { ok: true, state: previewState };
  }
}

function rebuildPreview() {
  const status = previewState.status;
  previewState = Model.buildState({
    classes: previewState.classes,
    activeYear: previewState.activeYear,
    yearSnapshots: previewState.yearSnapshots,
    yearOrder: previewState.yearOrder,
    classSettings: previewState.classSettings,
    settings: previewState.settings,
    lastSync: previewState.lastSync,
    status,
    error: previewState.error,
    loginRequired: previewState.loginRequired
  });
  previewState.status = status;
  previewState.demo = true;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
