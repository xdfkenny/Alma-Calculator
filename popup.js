const CHROME_RUNTIME_AVAILABLE = typeof chrome !== "undefined" && Boolean(chrome.runtime?.sendMessage);
const Model = window.AlmaModel;

const ICONS = {
  refresh: '<path d="M20 11a8 8 0 0 0-14.8-4L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.8 4L21 15"/><path d="M21 20v-5h-5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2a2 2 0 1 1-4 0V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1A2 2 0 1 1 4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.4 7A2 2 0 1 1 7.2 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1A2 2 0 1 1 20 7.2l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.8 1Z"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  book: '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5v-17Z"/><path d="M5 4.5v17"/><path d="M9 6h6M9 10h5"/>',
  chart: '<path d="M4 19V5"/><path d="M8 19v-6"/><path d="M12 19V9"/><path d="M16 19v-4"/><path d="M20 19V7"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  award: '<circle cx="12" cy="9" r="5"/><path d="m8.5 13-1.7 7L12 17l5.2 3-1.7-7"/>',
  warning: '<path d="M12 3 2.7 20h18.6L12 3Z"/><path d="M12 9v5M12 17h.01"/>',
  external: '<path d="M14 4h6v6"/><path d="m20 4-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>'
};

let previewState = Model.createDemoState();
let currentState = CHROME_RUNTIME_AVAILABLE ? Model.buildState({}) : previewState;
let activeTab = "overview";
const openClassDetails = new Set();
const elements = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  hydrateIcons(document);
  wireEvents();
  loadState();
});

function cacheElements() {
  [
    "syncMeta",
    "almaButton",
    "syncIconButton",
    "optionsButton",
    "statusPill",
    "statusText",
    "yearPill",
    "statusDetail",
    "messageBanner",
    "gpaStat",
    "gpaDelta",
    "gpaRing",
    "ringValue",
    "setupCard",
    "setupCreditsButton",
    "trackSwitcher",
    "trackHint",
    "avgStat",
    "avgFoot",
    "ibPointsStat",
    "ibPointsFoot",
    "includedStat",
    "includedFoot",
    "gradeAvgStat",
    "gradeAvgFoot",
    "gradeAvgEstimate",
    "diplomaCard",
    "diplomaPoints",
    "diplomaMax",
    "diplomaBadge",
    "diplomaProgress",
    "diplomaNote",
    "diplomaChips",
    "openIbTab",
    "trendDelta",
    "sparkline",
    "overviewClasses",
    "viewAllClasses",
    "classTabCount",
    "classCountText",
    "classList",
    "ibStatusBadge",
    "ibHero",
    "ibTotal",
    "ibTotalFoot",
    "ibSubjectsPoints",
    "ibCorePoints",
    "ibAverage",
    "tokEnabledInput",
    "eeEnabledInput",
    "casEnabledInput",
    "tokSelect",
    "eeSelect",
    "casSelect",
    "coreDetected",
    "ibSubjectCount",
    "ibSubjects",
    "ibChecklist",
    "certificateCard",
    "certificateCopy",
    "compareButton",
    "yearList",
    "syncButton",
    "syncButtonText",
    "loginButton",
    "emptyStateTemplate",
    "emptyYearsTemplate"
  ].forEach((id) => {
    elements[id] = document.getElementById(id);
  });
  elements.tabButtons = Array.from(document.querySelectorAll(".tab"));
  elements.panels = {
    overview: document.getElementById("panel-overview"),
    classes: document.getElementById("panel-classes"),
    ib: document.getElementById("panel-ib"),
    years: document.getElementById("panel-years")
  };
  elements.coreCard = document.querySelector(".core-card");
  elements.ibSubjectsSection = document.querySelector(".ib-subjects-section");
}

function wireEvents() {
  elements.syncButton.addEventListener("click", syncGrades);
  elements.syncIconButton.addEventListener("click", syncGrades);
  elements.loginButton.addEventListener("click", startLogin);
  elements.compareButton.addEventListener("click", compareYears);
  elements.almaButton.addEventListener("click", openAlma);
  elements.optionsButton.addEventListener("click", openOptions);
  elements.openIbTab.addEventListener("click", () => switchTab("ib"));
  elements.viewAllClasses.addEventListener("click", () => switchTab("classes"));
  elements.setupCreditsButton.addEventListener("click", openOptions);

  elements.tabButtons.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  elements.trackSwitcher.addEventListener("click", (event) => {
    const button = event.target.closest("[data-track]");
    if (!button) return;
    updateTrack(button.dataset.track);
  });

  elements.classList.addEventListener("change", handleClassControl);
  elements.classList.addEventListener("toggle", (event) => {
    if (!event.target.classList?.contains("class-detail")) return;
    const card = event.target.closest(".class-card");
    if (!card) return;
    if (event.target.open) openClassDetails.add(card.dataset.classId);
    else openClassDetails.delete(card.dataset.classId);
  }, true);
  elements.ibSubjects.addEventListener("change", handleIbSubjectControl);
  elements.tokSelect.addEventListener("change", () => updateCore({ tok: elements.tokSelect.value }));
  elements.eeSelect.addEventListener("change", () => updateCore({ ee: elements.eeSelect.value }));
  elements.casSelect.addEventListener("change", () => {
    const value = elements.casSelect.value;
    updateCore({ cas: value === "complete" ? true : value === "incomplete" ? false : null });
  });
  elements.tokEnabledInput.addEventListener("change", () => updateCore({ tokEnabled: elements.tokEnabledInput.checked }));
  elements.eeEnabledInput.addEventListener("change", () => updateCore({ eeEnabled: elements.eeEnabledInput.checked }));
  elements.casEnabledInput.addEventListener("change", () => updateCore({ casEnabled: elements.casEnabledInput.checked }));

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='sync-empty']")) {
      syncGrades();
    }
  });

  if (CHROME_RUNTIME_AVAILABLE) {
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === "SYNC_UPDATED") loadState();
    });
  }
}

/* ------------------------------------------------------------------ */
/* Data                                                               */
/* ------------------------------------------------------------------ */

async function loadState() {
  const response = await sendRuntimeMessage({ type: "GET_STATE" });
  if (response?.ok && response.state) {
    currentState = response.state;
  } else if (!CHROME_RUNTIME_AVAILABLE) {
    currentState = previewState;
  } else if (response?.error) {
    showMessage(response.error, "error");
  }
  render();
}

async function syncGrades() {
  setBusy(true, "Syncing");
  showMessage("");
  const response = await sendRuntimeMessage({ type: "START_SYNC" });
  setBusy(false, "Sync grades");

  if (response?.state) currentState = response.state;
  if (!response?.ok) {
    showMessage(response?.error || "Could not sync grades.", "error");
  } else if (response.warnings?.length) {
    showMessage(`Synced with ${response.warnings.length} class${response.warnings.length === 1 ? "" : "es"} that need a refresh.`, "warning");
  } else {
    showMessage("Grades are up to date.", "success");
  }
  render();
}

async function startLogin() {
  setBusy(true, "Signing in");
  showMessage("");
  const response = await sendRuntimeMessage({ type: "START_LOGIN" });
  setBusy(false, "Sync grades");

  if (response?.state) currentState = response.state;
  if (!response?.ok) showMessage(response?.error || "Could not sign in.", "error");
  else showMessage("Signed in to Alma.", "success");
  render();
}

async function compareYears() {
  setBusy(true, "Comparing");
  showMessage("");
  const response = await sendRuntimeMessage({ type: "START_YEAR_COMPARE" });
  setBusy(false, "Sync grades");

  if (response?.state) currentState = response.state;
  if (!response?.ok) showMessage(response?.error || "Could not compare school years.", "error");
  else if (response.warnings?.length) showMessage(response.warnings.join(" · "), "warning");
  else showMessage("School-year snapshots updated.", "success");
  render();
}

async function updateTrack(track) {
  const response = await sendRuntimeMessage({
    type: "SET_SETTINGS",
    settings: { track }
  });
  if (response?.state) currentState = response.state;
  if (!response?.ok) showMessage(response?.error || "Could not change the academic track.", "error");
  else showMessage(`Track set to ${Model.TRACK_LABELS[track] || track}.`, "success");
  render();
}

async function updateCore(core) {
  const response = await sendRuntimeMessage({ type: "SET_CORE", core });
  if (response?.state) currentState = response.state;
  if (!response?.ok) showMessage(response?.error || "Could not update the core grades.", "error");
  else showMessage("");
  render();
}

async function setClassSetting(classId, patch) {
  const response = await sendRuntimeMessage({
    type: "SET_CLASS_SETTINGS",
    classId,
    settings: patch
  });
  if (response?.state) currentState = response.state;
  if (!response?.ok) showMessage(response?.error || "Could not update that class.", "error");
  else showMessage("");
  render();
}

async function openAlma() {
  if (!CHROME_RUNTIME_AVAILABLE) {
    window.open("https://ciccaracas.getalma.com/", "_blank", "noopener");
    return;
  }
  await sendRuntimeMessage({ type: "OPEN_ALMA" });
}

function openOptions() {
  if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
    chrome.runtime.openOptionsPage();
    return;
  }
  window.open("options.html", "_blank", "noopener");
}

async function handleClassControl(event) {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const classId = control.dataset.classId;
  if (!classId) return;

  switch (control.dataset.action) {
    case "include":
      await setClassSetting(classId, { included: control.checked });
      break;
    case "program":
      await setClassSetting(classId, { program: control.value });
      break;
    case "level":
      await setClassSetting(classId, { level: control.value });
      break;
    case "credits":
      await setClassSetting(classId, { credits: Number(control.value) || 1 });
      break;
    case "creditsAuto": {
      const creditsInput = control.closest(".class-card")?.querySelector('input[data-action="credits"]');
      await setClassSetting(
        classId,
        control.checked
          ? { creditsAuto: true }
          : { creditsAuto: false, credits: Number(creditsInput?.value) || 1 }
      );
      break;
    }
    case "creditArea":
      await setClassSetting(classId, { creditArea: control.value });
      break;
    case "diploma":
      await setClassSetting(classId, { countsForDiploma: control.checked });
      break;
    default:
      break;
  }
}

async function handleIbSubjectControl(event) {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const classId = control.dataset.classId;
  if (!classId) return;

  if (control.dataset.action === "level") {
    await setClassSetting(classId, { level: control.value });
  } else if (control.dataset.action === "diploma") {
    await setClassSetting(classId, { countsForDiploma: control.checked });
  }
}

/* ------------------------------------------------------------------ */
/* Rendering                                                          */
/* ------------------------------------------------------------------ */

function render() {
  renderStatus();
  renderTabs();
  renderOverview();
  renderClasses();
  renderIb();
  renderYears();
}

function renderStatus() {
  const status = currentState.status || "idle";
  elements.statusPill.className = `status-pill ${status}`;
  elements.statusText.textContent = statusLabel(status);
  elements.yearPill.textContent = currentState.activeYear?.label || "No year";
  elements.syncMeta.textContent = currentState.lastSync
    ? `Updated ${Model.formatRelativeTime(currentState.lastSync)}`
    : "Your IB dashboard";
  elements.statusDetail.textContent = currentState.statusDetail
    || (currentState.summary?.includedCount
      ? `${currentState.summary.includedCount} classes included`
      : "Add credentials in Settings");

  if (currentState.error) {
    showMessage(currentState.error, "error");
  }
  updateBusyFromState(status);
}

function renderTabs() {
  elements.tabButtons.forEach((button) => {
    const isActive = button.dataset.tab === activeTab;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });
  Object.entries(elements.panels).forEach(([key, panel]) => {
    panel.classList.toggle("hidden", key !== activeTab);
  });
  elements.classTabCount.textContent = String(currentState.classes?.length ?? 0);
}

function renderOverview() {
  const summary = currentState.summary || {};
  const settings = currentState.settings || Model.DEFAULT_SETTINGS;
  const comparison = currentState.yearComparison || {};
  const gpa = summary.gpa;

  elements.gpaStat.textContent = Model.formatNumber(gpa, 2);
  elements.ringValue.textContent = Model.isFiniteNumber(gpa) ? `${Math.round((gpa / 4) * 100)}%` : "—";
  elements.gpaRing.style.setProperty("--ring-progress", String(Model.isFiniteNumber(gpa) ? (gpa / 4) * 100 : 0));
  elements.gpaDelta.innerHTML = comparison.previous && Model.isFiniteNumber(comparison.gpaDelta)
    ? `<strong>${Model.formatDelta(comparison.gpaDelta, 2)}</strong> vs ${escapeHtml(comparison.previous.label)}`
    : "No previous year yet";

  Array.from(elements.trackSwitcher.querySelectorAll("[data-track]")).forEach((button) => {
    const isActive = button.dataset.track === settings.track;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-checked", String(isActive));
  });
  elements.trackHint.textContent = settings.track === Model.TRACK.DIPLOMA
    ? "IB Diploma Programme"
    : settings.track === Model.TRACK.CERTIFICATE
      ? "Individual IB courses"
      : "School / MYP scale";
  elements.setupCard.classList.toggle("hidden", Boolean(settings.creditPlan?.initialized));

  elements.avgStat.textContent = Model.isFiniteNumber(summary.averagePercent)
    ? Model.formatPercent(summary.averagePercent, 0)
    : "—";
  elements.avgFoot.textContent = summary.ibCount || summary.mypCount
    ? `${summary.ibCount || 0} IB · ${summary.mypCount} MYP`
    : "Across included classes";

  const ib = summary.ib || {};
  const showIb = settings.track !== Model.TRACK.SCHOOL && ib.applicable;
  elements.ibPointsStat.textContent = showIb ? String(ib.total ?? 0) : "—";
  elements.ibPointsFoot.textContent = showIb
    ? settings.track === Model.TRACK.CERTIFICATE
      ? `${ib.points ?? 0} subject points`
      : `${ib.points ?? 0} subject pts + ${ib.corePoints ?? 0} core`
    : "Switch track to project IB points";

  const creditSummary = currentState.creditSummary;
  elements.includedStat.textContent = String(summary.includedCount ?? 0);
  elements.includedFoot.textContent = creditSummary
    ? `of ${summary.totalCount ?? 0} classes · ${formatCredit(creditSummary.totalEarned)}/${formatCredit(creditSummary.totalRequired)} credits`
    : `of ${summary.totalCount ?? 0} classes`;
  elements.gradeAvgStat.textContent = Model.isFiniteNumber(summary.gradeAverage)
    ? summary.gradeAverage.toFixed(2)
    : "—";
  elements.gradeAvgFoot.textContent = summary.gradeAverageCount
    ? `${summary.gradeAverageCount} course${summary.gradeAverageCount === 1 ? "" : "s"} · official 1–7`
    : "official 1–7";
  elements.gradeAvgEstimate.textContent = Model.isFiniteNumber(summary.gradeAverageEstimate)
    ? `${Model.formatPercent(summary.averagePercent, 1)} × 7/100 ≈ ${summary.gradeAverageEstimate.toFixed(2)} est.`
    : "";
  elements.gradeAvgEstimate.title = "Linear estimate from the average percentage. It is not an official IB grade.";

  renderDiplomaCard();
  renderSparkline();
  renderOverviewClasses();
}

function renderDiplomaCard() {
  const settings = currentState.settings || Model.DEFAULT_SETTINGS;
  const summary = currentState.summary || {};
  const ib = summary.ib || {};
  const diploma = ib.diploma;
  const card = elements.diplomaCard;

  card.classList.remove("hidden");

  if (settings.track === Model.TRACK.SCHOOL) {
    const average = summary.averagePercent;
    const creditSummary = currentState.creditSummary;
    elements.diplomaCard.querySelector(".eyebrow").textContent = "School track standing";
    elements.diplomaPoints.textContent = Model.isFiniteNumber(average) ? Model.formatPercent(average, 0) : "—";
    elements.diplomaMax.textContent = "/ 100%";
    elements.diplomaBadge.textContent = "School track";
    elements.diplomaBadge.className = "badge on-track";
    elements.diplomaProgress.style.width = `${Model.isFiniteNumber(average) ? Model.clamp(average, 0, 100) : 0}%`;
    elements.diplomaNote.textContent = `GPA ${Model.formatNumber(summary.gpa, 2)} is shown in the hero above and does not change with track.`;
    elements.diplomaChips.innerHTML = [
      chip(`${summary.ibCount || 0} IB`, "pass"),
      chip(`${summary.mypCount || 0} MYP`, "pending"),
      creditSummary ? chip(`${formatCredit(creditSummary.totalEarned)}/${formatCredit(creditSummary.totalRequired)} credits`, "pass") : ""
    ].join("");
    return;
  }

  if (!ib.applicable) {
    elements.diplomaCard.querySelector(".eyebrow").textContent = settings.track === Model.TRACK.CERTIFICATE
      ? "Course certificate"
      : "Full diploma projection";
    elements.diplomaPoints.textContent = "—";
    elements.diplomaMax.textContent = settings.track === Model.TRACK.CERTIFICATE ? "/ —" : "/ 45";
    elements.diplomaBadge.textContent = "No DP courses";
    elements.diplomaBadge.className = "badge incomplete";
    elements.diplomaProgress.style.width = "0%";
    elements.diplomaNote.textContent = "Mark courses as IB DP in Classes to start projecting points.";
    elements.diplomaChips.innerHTML = "";
    return;
  }

  if (settings.track === Model.TRACK.CERTIFICATE) {
    elements.diplomaCard.querySelector(".eyebrow").textContent = "Course certificate";
    elements.diplomaPoints.textContent = String(ib.total ?? 0);
    elements.diplomaMax.textContent = `/ ${ib.max ?? 0}`;
    elements.diplomaBadge.textContent = "Certificate";
    elements.diplomaBadge.className = "badge on-track";
    elements.diplomaProgress.style.width = `${ib.max ? (ib.total / ib.max) * 100 : 0}%`;
    elements.diplomaNote.textContent = `${ib.subjectCount || 0} IB subjects counted. Core points and diploma conditions do not apply. GPA is unchanged by track.`;
    elements.diplomaChips.innerHTML = [
      chip(`${ib.points || 0} subject pts`, "pass"),
      chip(`Avg ${Model.formatNumber(ib.averageGrade, 2)} / 7`, "pass"),
      chip(`GPA ${Model.formatNumber(summary.gpa, 2)}`, "pass")
    ].join("");
    return;
  }

  const status = diploma?.status || "incomplete";
  elements.diplomaCard.querySelector(".eyebrow").textContent = "Full diploma projection";
  elements.diplomaPoints.textContent = String(diploma?.total ?? 0);
  elements.diplomaMax.textContent = "/ 45";
  elements.diplomaBadge.textContent = diplomaBadgeLabel(status);
  elements.diplomaBadge.className = `badge ${status}`;
  elements.diplomaProgress.style.width = `${diploma ? (diploma.total / 45) * 100 : 0}%`;
  elements.diplomaNote.textContent = diploma
    ? `${diploma.points} subject points + ${diploma.corePoints} core points. ${diploma.selected.length}/6 subjects counted.`
    : "Add DP courses to project your diploma points.";

  const checks = diploma?.checks || [];
  elements.diplomaChips.innerHTML = checks.slice(0, 4).map((check) => {
    const stateName = check.pass ? "pass" : check.pending ? "pending" : "fail";
    return chip(check.label, stateName);
  }).join("");
}

function renderSparkline() {
  const rows = currentState.yearComparison?.rows || [];
  const gpas = rows.filter((row) => Model.isFiniteNumber(row.gpa));
  elements.sparkline.innerHTML = "";
  const delta = currentState.yearComparison?.gpaDelta;
  elements.trendDelta.textContent = Model.isFiniteNumber(delta)
    ? `${Model.formatDelta(delta, 2)} GPA`
    : "No comparison";
  elements.trendDelta.className = `delta-chip ${Model.isFiniteNumber(delta) ? (delta >= 0 ? "positive" : "negative") : ""}`;

  if (!gpas.length) {
    elements.sparkline.innerHTML = '<p class="footnote">Sync a few grades to build a trend.</p>';
    return;
  }

  const maxGpa = Math.max(4, ...gpas.map((row) => row.gpa));
  gpas.forEach((row) => {
    const item = document.createElement("div");
    item.className = `spark-row ${row.active ? "active" : ""}`;
    item.title = `${row.label}: ${Model.formatNumber(row.gpa, 2)} GPA`;

    const value = document.createElement("span");
    value.className = "spark-value";
    value.textContent = Model.formatNumber(row.gpa, 2);

    const bar = document.createElement("div");
    bar.className = "spark-bar";
    const fill = document.createElement("span");
    fill.className = "spark-fill";
    fill.style.height = `${Math.max(7, (row.gpa / maxGpa) * 100)}%`;
    bar.append(fill);

    const label = document.createElement("span");
    label.className = "spark-label";
    label.textContent = row.label;

    item.append(value, bar, label);
    elements.sparkline.append(item);
  });
}

function renderOverviewClasses() {
  const classes = (currentState.classes || []).filter((entry) => entry.included && Model.isFiniteNumber(entry.gpa));
  elements.overviewClasses.innerHTML = "";
  if (!classes.length) {
    appendTemplate(elements.emptyStateTemplate, elements.overviewClasses);
    return;
  }

  const top = [...classes].sort((a, b) => (b.gpa ?? -1) - (a.gpa ?? -1)).slice(0, 4);
  top.forEach((classGrade) => {
    const row = document.createElement("article");
    row.className = "mini-row";

    const grade = document.createElement("span");
    grade.className = `mini-grade ${gradeTone(classGrade)}`;
    grade.textContent = shortGrade(classGrade);

    const info = document.createElement("div");
    info.className = "mini-info";
    const title = document.createElement("div");
    title.className = "mini-title";
    title.textContent = classGrade.className;
    const sub = document.createElement("div");
    sub.className = "mini-sub";
    sub.textContent = [classGrade.teacherName, classGrade.periodLabel, classGrade.programLabel].filter(Boolean).join(" · ");
    info.append(title, sub);

    const value = document.createElement("span");
    value.className = "mini-value";
    value.textContent = `GPA ${Model.formatNumber(classGrade.gpa, 2)}`;

    row.append(grade, info, value);
    elements.overviewClasses.append(row);
  });
}

function renderClasses() {
  const classes = currentState.classes || [];
  const excluded = classes.filter((entry) => !entry.included).length;
  const skipped = currentState.skippedCount || 0;
  elements.classCountText.textContent = `${classes.length} ${classes.length === 1 ? "class" : "classes"}${excluded ? ` · ${excluded} excluded` : ""}${skipped ? ` · ${skipped} skipped` : ""}`;
  elements.classList.innerHTML = "";

  if (!classes.length) {
    appendTemplate(elements.emptyStateTemplate, elements.classList);
    return;
  }

  classes.forEach((classGrade) => {
    elements.classList.append(buildClassCard(classGrade));
  });
}

function buildClassCard(classGrade) {
  const card = document.createElement("article");
  card.className = `class-card ${classGrade.included ? "" : "excluded"}`;
  card.dataset.classId = classGrade.classId;

  const row = document.createElement("div");
  row.className = "class-row";

  const grade = document.createElement("div");
  grade.className = `class-grade ${gradeTone(classGrade)} ${classGrade.program === "school" && classGrade.letter ? "letter" : ""}`;
  grade.textContent = shortGrade(classGrade);

  const main = document.createElement("div");
  main.className = "class-main";

  const title = document.createElement("h3");
  title.className = "class-title";
  title.textContent = classGrade.className;

  const sub = document.createElement("p");
  sub.className = "class-sub";
  sub.textContent = [classGrade.teacherName, classGrade.periodLabel, classGrade.classCode].filter(Boolean).join(" · ") || "Alma course";

  const meta = document.createElement("div");
  meta.className = "class-meta";
  meta.append(pill(classGrade.programLabel, `program ${programClass(classGrade.program)}`));
  meta.append(pill(classGrade.gradeLabel, "score"));
  if (!classGrade.coreRole && ["DP", "MYP", "CUSTOM"].includes(classGrade.ibProgramme) && classGrade.ibGroupShort) {
    const groupPill = pill(classGrade.ibGroupShort, "level");
    groupPill.title = classGrade.ibGroupLabel || "";
    meta.append(groupPill);
  }
  if (classGrade.coreRole) meta.append(pill(`Core · ${classGrade.coreRole.toUpperCase()}`, "level"));
  meta.append(pill(
    classGrade.creditArea === "none"
      ? "No grad credit"
      : `${classGrade.creditAreaLabel}${classGrade.creditRequired ? ` · ${formatCredit(classGrade.creditRequired)} req` : ""}`,
    "soft"
  ));
  if (classGrade.program !== "myp" && Model.isFiniteNumber(classGrade.percent)) {
    meta.append(pill(Model.formatPercent(classGrade.percent, 0), "soft"));
  }
  if (classGrade.credits !== 1) meta.append(pill(`${classGrade.credits} cr`, "soft"));
  if (!classGrade.included) meta.append(pill("Excluded", "soft"));

  main.append(title, sub, meta);
  main.append(buildCategoryBars(classGrade));

  const controls = document.createElement("div");
  controls.className = "class-controls";
  controls.append(buildSwitch(classGrade));
  const gpa = document.createElement("span");
  gpa.className = "class-gpa";
  gpa.textContent = `GPA ${Model.formatNumber(classGrade.gpa, 2)}`;
  controls.append(gpa);

  row.append(grade, main, controls);
  card.append(row, buildClassDetail(classGrade));
  return card;
}

function buildCategoryBars(classGrade) {
  const wrap = document.createElement("div");
  wrap.className = "category-bars";
  const categories = (classGrade.categories || [])
    .filter((category) => Model.isFiniteNumber(category.percent))
    .slice(0, 4);

  if (!categories.length) return wrap;

  categories.forEach((category) => {
    const head = document.createElement("div");
    head.className = "category-bar-head";
    const label = document.createElement("span");
    label.textContent = category.letter
      ? `${category.letter} · ${category.name}`
      : category.name;
    const score = document.createElement("span");
    score.textContent = Model.formatPercent(category.percent, 0);
    head.append(label, score);

    const track = document.createElement("div");
    track.className = "category-bar-track";
    const fill = document.createElement("span");
    fill.className = "category-bar-fill";
    fill.style.width = `${Model.clamp(category.percent, 0, 100)}%`;
    track.append(fill);

    wrap.append(head, track);
  });

  return wrap;
}

function buildSwitch(classGrade) {
  const label = document.createElement("label");
  label.className = "switch";
  label.setAttribute("aria-label", `${classGrade.included ? "Exclude" : "Include"} ${classGrade.className} in calculations`);

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = classGrade.included;
  input.dataset.action = "include";
  input.dataset.classId = classGrade.classId;

  const track = document.createElement("span");
  track.className = "switch-track";
  const thumb = document.createElement("span");
  thumb.className = "switch-thumb";
  track.append(thumb);

  label.append(input, track);
  return label;
}

function buildClassDetail(classGrade) {
  const details = document.createElement("details");
  details.className = "class-detail";
  details.open = openClassDetails.has(classGrade.classId);

  const summary = document.createElement("summary");
  summary.textContent = "Course rules";
  details.append(summary);

  const grid = document.createElement("div");
  grid.className = "detail-grid";

  const creditAreaOptions = [
    ["auto", classGrade.creditArea === "none" ? "Auto · Not counted" : `Auto · ${classGrade.creditAreaLabel}`],
    ...Model.CREDIT_AREAS.map((area) => [area.key, area.label]),
    ["none", "Not counted"]
  ];
  const countsField = checkboxField(
    "Counts for IB points",
    "diploma",
    classGrade.classId,
    classGrade.coreRole ? false : classGrade.countsForDiploma
  );
  if (classGrade.program !== "dp" || classGrade.coreRole) {
    const input = countsField.querySelector("input");
    if (input) input.disabled = true;
  }
  const autoCreditsField = checkboxField(
    "Auto credits",
    "creditsAuto",
    classGrade.classId,
    classGrade.creditsAuto
  );
  const creditsField = numberField("Credits", "credits", classGrade.classId, classGrade.credits, 0.25, 5, 0.25);
  const creditsInput = creditsField.querySelector("input");
  if (creditsInput) {
    creditsInput.title = classGrade.creditsAuto
      ? `Auto: ${(classGrade.terms || []).length || 2} semester(s) × ${classGrade.creditPerSemester} = ${formatCredit(classGrade.credits)}`
      : "Manual credit value";
  }
  const creditAreaField = selectField("Credit area", "creditArea", classGrade.classId, classGrade.creditAreaSetting || "auto", creditAreaOptions);
  creditAreaField.classList.add("full");
  grid.append(
    selectField("Program", "program", classGrade.classId, classGrade.programSetting || "auto", [
      ["auto", "Auto detect"],
      ["dp", "IB DP"],
      ["certificate", "IB Certificate"],
      ["myp", "MYP"],
      ["school", "School"]
    ]),
    selectField("Level", "level", classGrade.classId, classGrade.level || "", [
      ["", "Not set"],
      ["HL", "HL"],
      ["SL", "SL"]
    ]),
    creditsField,
    countsField,
    autoCreditsField,
    creditAreaField
  );

  const note = document.createElement("p");
  note.className = "detail-note";
  const groupText = ["DP", "MYP", "CUSTOM"].includes(classGrade.ibProgramme) && classGrade.ibGroupLabel
    ? ` · ${classGrade.ibGroupLabel}`
    : "";
  note.textContent = `Detected ${Model.PROGRAM_LABELS[classGrade.program] || "school"}${groupText} · ${classGrade.scale === "myp8" ? "MYP 0–8" : classGrade.scale === "ib7" ? "IB 1–7" : "percentage"} scale`;
  grid.append(note);

  details.append(grid);
  return details;
}

function renderIb() {
  const settings = currentState.settings || Model.DEFAULT_SETTINGS;
  const summary = currentState.summary || {};
  const ib = summary.ib || {};
  const diploma = ib.diploma;
  const isDiploma = settings.track === Model.TRACK.DIPLOMA;
  const isCertificate = settings.track === Model.TRACK.CERTIFICATE;

  elements.ibStatusBadge.className = `badge ${
    settings.track === Model.TRACK.SCHOOL
      ? "incomplete"
      : isCertificate
        ? "on-track"
        : diploma?.status || "incomplete"
  }`;
  elements.ibStatusBadge.textContent = settings.track === Model.TRACK.SCHOOL
    ? "School track"
    : isCertificate
      ? "Certificate"
      : diplomaBadgeLabel(diploma?.status || "incomplete");

  elements.ibTotal.textContent = ib.applicable ? String(ib.total ?? 0) : "—";
  elements.ibTotalFoot.textContent = settings.track === Model.TRACK.SCHOOL
    ? "IB points are disabled on the school track"
    : `of ${ib.max ?? 45} points`;
  elements.ibSubjectsPoints.textContent = ib.applicable ? String(ib.points ?? 0) : "—";
  elements.ibCorePoints.textContent = ib.applicable ? String(ib.corePoints ?? 0) : "—";
  elements.ibAverage.textContent = ib.applicable ? Model.formatNumber(ib.averageGrade, 2) : "—";

  const coreSettings = settings.core || {};
  const tokEnabled = coreSettings.tokEnabled !== false;
  const eeEnabled = coreSettings.eeEnabled !== false;
  const casEnabled = coreSettings.casEnabled !== false;
  elements.coreCard.classList.toggle("hidden", settings.track === Model.TRACK.SCHOOL);
  elements.coreCard.querySelector(".card-heading .muted").textContent = isCertificate
    ? "Optional for certificates"
    : "TOK + EE = up to 3 points";
  const detected = currentState.summary?.ib?.coreDetected || {};
  const detectedGrades = detected.grades || {};
  elements.tokEnabledInput.checked = tokEnabled;
  elements.eeEnabledInput.checked = eeEnabled;
  elements.casEnabledInput.checked = casEnabled;
  elements.tokSelect.value = coreSettings.tok || detectedGrades.tok || "";
  elements.eeSelect.value = coreSettings.ee || detectedGrades.ee || "";
  elements.casSelect.value = coreSettings.cas === true ? "complete" : coreSettings.cas === false ? "incomplete" : "";
  elements.tokSelect.disabled = !tokEnabled;
  elements.eeSelect.disabled = !eeEnabled;
  elements.casSelect.disabled = !casEnabled;

  const detectedLabels = [
    detected.tok ? `TOK${detectedGrades.tok ? ` (${detectedGrades.tok})` : ""}` : null,
    detected.ee ? `EE${detectedGrades.ee ? ` (${detectedGrades.ee})` : ""}` : null,
    detected.cas ? "CAS" : null
  ].filter(Boolean);
  elements.coreDetected.textContent = detectedLabels.length
    ? `Detected in Alma: ${detectedLabels.join(", ")}. Toggle off anything you are not taking.`
    : "No TOK, EE, or CAS class found on the Alma schedule. Toggle on the parts you want to include.";

  elements.certificateCard.classList.toggle("hidden", !isCertificate);
  if (isCertificate) {
    const certificate = ib.certificate;
    elements.certificateCopy.textContent = certificate?.subjects?.length
      ? `${certificate.subjects.length} subjects · ${certificate.points} points · GPA ${Model.formatNumber(summary.gpa, 2)}`
      : "Add an IB DP course to build a certificate total.";
  }

  if (settings.track === Model.TRACK.SCHOOL) {
    elements.ibSubjectCount.textContent = "School track";
    elements.ibSubjects.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = '<div class="empty-mark" aria-hidden="true"><span class="icon" data-icon="info"></span></div><h3>School / MYP track</h3><p>Change the academic track on Overview to see IB points and diploma conditions.</p>';
    elements.ibSubjects.append(empty);
    hydrateIcons(empty);
    elements.ibChecklist.classList.add("hidden");
    return;
  }

  if (!ib.applicable) {
    elements.ibSubjectCount.textContent = "0 counted";
    elements.ibSubjects.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = '<div class="empty-mark" aria-hidden="true"><span class="icon" data-icon="award"></span></div><h3>No IB subjects</h3><p>Switch to Full Diploma or Certificate and mark a course as IB DP.</p>';
    elements.ibSubjects.append(empty);
    hydrateIcons(empty);
    elements.ibChecklist.classList.add("hidden");
    return;
  }

  const selectedIds = new Set((diploma?.selected || []).map((entry) => entry.classId));
  const dpClasses = (currentState.classes || [])
    .filter((entry) => (entry.program === "dp" || entry.program === "certificate") && !entry.coreRole)
    .sort((a, b) => (b.grade ?? -1) - (a.grade ?? -1));

  elements.ibSubjectCount.textContent = isDiploma
    ? `${diploma?.selected?.length || 0} of 6 counted`
    : `${dpClasses.filter((entry) => entry.included).length} subjects`;

  elements.ibSubjects.innerHTML = "";
  if (!dpClasses.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = '<div class="empty-mark" aria-hidden="true"><span class="icon" data-icon="book"></span></div><h3>No DP courses</h3><p>Mark a class as IB DP in the Classes tab.</p>';
    elements.ibSubjects.append(empty);
    hydrateIcons(empty);
  } else {
    dpClasses.forEach((classGrade) => {
      elements.ibSubjects.append(buildIbSubject(classGrade, selectedIds, isDiploma));
    });
  }

  elements.ibChecklist.classList.toggle("hidden", !isDiploma || !diploma);
  elements.ibChecklist.innerHTML = "";
  if (isDiploma && diploma) {
    diploma.checks.forEach((check) => {
      elements.ibChecklist.append(buildCheckRow(check));
    });
  }
}

function buildIbSubject(classGrade, selectedIds, isDiploma) {
  const row = document.createElement("article");
  row.className = `ib-subject ${isDiploma && !selectedIds.has(classGrade.classId) ? "bench" : ""}`;

  const grade = document.createElement("span");
  grade.className = "ib-subject-grade";
  grade.textContent = Model.isFiniteNumber(classGrade.grade) ? String(classGrade.grade) : "—";

  const copy = document.createElement("div");
  copy.className = "ib-subject-copy";
  const name = document.createElement("div");
  name.className = "ib-subject-name";
  name.textContent = classGrade.className;
  const isCounted = !isDiploma || classGrade.countsForDiploma;
  const sub = document.createElement("div");
  sub.className = "ib-subject-sub";
  sub.textContent = [
    classGrade.gradeLabel,
    isDiploma ? (isCounted ? "counted" : "not counted") : "certificate",
    Model.isFiniteNumber(classGrade.percent) ? Model.formatPercent(classGrade.percent, 0) : null
  ].filter(Boolean).join(" · ");
  copy.append(name, sub);

  const controls = document.createElement("div");
  controls.className = "ib-subject-controls";

  const level = document.createElement("select");
  level.dataset.action = "level";
  level.dataset.classId = classGrade.classId;
  level.setAttribute("aria-label", `Level for ${classGrade.className}`);
  [["", "—"], ["HL", "HL"], ["SL", "SL"]].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = (classGrade.level || "") === value;
    level.append(option);
  });
  controls.append(level);

  if (isDiploma) {
    const countLabel = document.createElement("label");
    countLabel.className = "count-toggle";
    countLabel.title = "Counts toward the diploma";
    const countInput = document.createElement("input");
    countInput.type = "checkbox";
    countInput.checked = classGrade.countsForDiploma;
    countInput.dataset.action = "diploma";
    countInput.dataset.classId = classGrade.classId;
    countInput.setAttribute("aria-label", `Count ${classGrade.className} toward the diploma`);
    countLabel.append(countInput);
    controls.append(countLabel);
  }

  row.append(grade, copy, controls);
  return row;
}

function buildCheckRow(check) {
  const stateName = check.pass ? "pass" : check.pending ? "pending" : "fail";
  const row = document.createElement("div");
  row.className = "check-row";

  const icon = document.createElement("span");
  icon.className = `check-icon ${stateName}`;
  icon.innerHTML = `<span class="icon" data-icon="${check.pass ? "check" : check.pending ? "clock" : "x"}"></span>`;

  const copy = document.createElement("div");
  copy.className = "check-copy";
  const label = document.createElement("div");
  label.className = "check-label";
  label.textContent = check.label;
  const detail = document.createElement("div");
  detail.className = "check-detail";
  detail.textContent = check.detail;
  copy.append(label, detail);

  const status = document.createElement("span");
  status.className = "check-status";
  status.textContent = check.pass ? "PASS" : check.pending ? "PENDING" : "FIX";

  row.append(icon, copy, status);
  hydrateIcons(row);
  return row;
}

function renderYears() {
  const rows = currentState.yearComparison?.rows || [];
  elements.yearList.innerHTML = "";
  if (!rows.length) {
    appendTemplate(elements.emptyYearsTemplate, elements.yearList);
    return;
  }

  rows.forEach((row) => {
    const item = document.createElement("article");
    item.className = `year-row ${row.active ? "active" : ""}`;

    const main = document.createElement("div");
    main.className = "year-main";
    const label = document.createElement("div");
    label.className = "year-label";
    label.textContent = row.label;
    if (row.active) {
      const active = document.createElement("span");
      active.className = "badge on-track";
      active.textContent = "Current";
      label.append(active);
    }

    const meta = document.createElement("div");
    meta.className = "year-meta";
    meta.textContent = [
      `${row.summary?.includedCount ?? 0} classes`,
      Model.isFiniteNumber(row.averagePercent) ? `${Model.formatPercent(row.averagePercent, 0)} average` : null,
      row.summary?.ib?.applicable ? `${row.summary.ib.total} IB pts` : null
    ].filter(Boolean).join(" · ");

    const bar = document.createElement("div");
    bar.className = "year-bar";
    const fill = document.createElement("span");
    fill.style.width = `${Model.isFiniteNumber(row.gpa) ? (row.gpa / 4) * 100 : 0}%`;
    bar.append(fill);

    main.append(label, meta, bar);

    const value = document.createElement("div");
    value.className = "year-value";
    const gpa = document.createElement("span");
    gpa.className = "year-gpa";
    gpa.textContent = Model.formatNumber(row.gpa, 2);
    value.append(gpa);

    if (row.active && Model.isFiniteNumber(currentState.yearComparison?.gpaDelta)) {
      const delta = document.createElement("span");
      const change = currentState.yearComparison.gpaDelta;
      delta.className = `year-delta ${change >= 0 ? "positive" : "negative"}`;
      delta.textContent = `${Model.formatDelta(change, 2)} vs prev`;
      value.append(delta);
    }

    item.append(main, value);
    elements.yearList.append(item);
  });
}

/* ------------------------------------------------------------------ */
/* UI helpers                                                         */
/* ------------------------------------------------------------------ */

function switchTab(tab) {
  if (!elements.panels[tab]) return;
  activeTab = tab;
  renderTabs();
}

function setBusy(isBusy, label = "Sync grades") {
  elements.syncButton.disabled = isBusy;
  elements.syncIconButton.disabled = isBusy;
  elements.loginButton.disabled = isBusy;
  elements.compareButton.disabled = isBusy;
  elements.syncButton.querySelector(".button-spinner").classList.toggle("hidden", !isBusy);
  elements.syncButtonText.textContent = isBusy ? label : "Sync grades";
  elements.syncIconButton.classList.toggle("syncing", isBusy);
}

function updateBusyFromState(status) {
  const busy = status === "syncing" || status === "authenticating";
  setBusy(busy, status === "authenticating" ? "Signing in" : "Syncing");
}

function showMessage(message, tone = "error") {
  const text = String(message || "").trim();
  elements.messageBanner.textContent = text;
  elements.messageBanner.className = text ? `message-banner ${tone}` : "message-banner hidden";
}

function appendTemplate(template, container) {
  const fragment = template.content.cloneNode(true);
  container.append(fragment);
  hydrateIcons(container);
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

function pill(text, classes = "") {
  const element = document.createElement("span");
  element.className = `pill ${classes}`.trim();
  element.textContent = text;
  return element;
}

function chip(text, stateName) {
  return `<span class="check-chip ${stateName}">${stateName === "pass" ? "✓" : stateName === "pending" ? "·" : "!"} ${escapeHtml(text)}</span>`;
}

function selectField(labelText, action, classId, value, options) {
  const label = document.createElement("label");
  label.className = "detail-field";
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

function numberField(labelText, action, classId, value, min, max, step) {
  const label = document.createElement("label");
  label.className = "detail-field";
  const span = document.createElement("span");
  span.textContent = labelText;
  const input = document.createElement("input");
  input.type = "number";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.dataset.action = action;
  input.dataset.classId = classId;
  label.append(span, input);
  return label;
}

function checkboxField(labelText, action, classId, checked) {
  const label = document.createElement("label");
  label.className = "detail-check";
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

function statusLabel(status) {
  const labels = {
    idle: "Idle",
    online: "Online",
    syncing: "Syncing",
    authenticating: "Signing in",
    error: "Error",
    login_required: "Re-auth needed",
    login_failed: "Login failed",
    needs_credentials: "Needs setup"
  };
  return labels[status] || String(status || "idle").replace(/_/g, " ");
}

function diplomaBadgeLabel(status) {
  const labels = {
    eligible: "Eligible",
    "on-track": "On track",
    "at-risk": "At risk",
    "not-eligible": "Not eligible",
    incomplete: "Incomplete"
  };
  return labels[status] || "Incomplete";
}

function formatCredit(value) {
  if (!Model.isFiniteNumber(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ------------------------------------------------------------------ */
/* Messaging                                                          */
/* ------------------------------------------------------------------ */

async function sendRuntimeMessage(message) {
  if (!CHROME_RUNTIME_AVAILABLE) return handlePreviewMessage(message);
  try {
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    return { ok: false, error: error?.message || "The background service is unavailable." };
  }
}

async function handlePreviewMessage(message) {
  await delay(120);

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
    case "SET_EXCLUDED_CLASSES": {
      const excluded = new Set(message.classIds || []);
      const classSettings = { ...previewState.classSettings };
      (previewState.classes || []).forEach((entry) => {
        classSettings[entry.classId] = {
          ...(classSettings[entry.classId] || {}),
          included: !excluded.has(entry.classId)
        };
      });
      previewState = { ...previewState, classSettings };
      rebuildPreview();
      return { ok: true, state: previewState };
    }
    case "START_LOGIN":
    case "START_SYNC":
    case "START_YEAR_COMPARE":
      previewState = {
        ...previewState,
        status: "online",
        statusDetail: "Demo sync complete",
        lastSync: new Date().toISOString(),
        error: "",
        loginRequired: false
      };
      return { ok: true, state: previewState };
    default:
      return { ok: true, state: previewState };
  }
}

function rebuildPreview() {
  const previousStatus = previewState.status;
  const previousDetail = previewState.statusDetail;
  previewState = Model.buildState({
    classes: previewState.classes,
    activeYear: previewState.activeYear,
    yearSnapshots: previewState.yearSnapshots,
    yearOrder: previewState.yearOrder,
    classSettings: previewState.classSettings,
    settings: previewState.settings,
    lastSync: previewState.lastSync,
    status: previousStatus,
    error: previewState.error,
    loginRequired: previewState.loginRequired
  });
  previewState.status = previousStatus;
  previewState.statusDetail = previousDetail;
  previewState.demo = true;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
