importScripts("shared/model.js");

const Model = self.AlmaModel;

const ALMA_ORIGIN = "https://ciccaracas.getalma.com";
const ALMA_HOME_URL = `${ALMA_ORIGIN}/`;
const ALMA_SCHEDULE_URL = `${ALMA_ORIGIN}/home/schedule`;
const SCRAPE_DELAY_MS = 650;
const RETRY_DELAY_MS = 2800;
const LOGIN_TIMEOUT_MS = 20000;
const PAGE_LOAD_TIMEOUT_MS = 15000;
const MAX_COMPARE_YEARS = 4;

const STORAGE_KEYS = [
  "classes",
  "activeYear",
  "yearSnapshots",
  "yearOrder",
  "classSettings",
  "settings",
  "excludedClassIds",
  "ibOverrides",
  "lastSync",
  "status",
  "statusDetail",
  "error",
  "loginRequired",
  "credentials"
];

let activeSync = null;

chrome.runtime.onInstalled.addListener(async (details) => {
  const stored = await getStorage(STORAGE_KEYS);
  const migrated = Model.migratePreferences(stored);
  await chrome.storage.local.set({
    settings: migrated.settings,
    classSettings: migrated.classSettings,
    // The legacy fields have been folded into classSettings. Clearing them
    // prevents an old exclusion from overriding a newer course rule.
    excludedClassIds: [],
    ibOverrides: {},
    status: stored.status || "idle",
    yearSnapshots: stored.yearSnapshots || {},
    yearOrder: stored.yearOrder || []
  });

  if (details.reason === "install") {
    try {
      const opening = chrome.runtime.openOptionsPage();
      if (opening && typeof opening.catch === "function") opening.catch(() => {});
    } catch {
      // The options page can still be opened from the popup or extension menu.
    }
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch((error) => {
      console.error("Alma Gradebook background error:", error);
      sendResponse({
        ok: false,
        error: error?.message || "Unexpected background error"
      });
    });
  return true;
});

async function handleMessage(message) {
  switch (message?.type) {
    case "GET_STATE":
      return { ok: true, state: await buildState() };
    case "START_LOGIN":
      return startLoginFlow();
    case "START_SYNC":
      return startSyncFlow();
    case "START_YEAR_COMPARE":
      return startYearCompareFlow();
    case "OPEN_ALMA":
      return openOrReuseAlmaTab(ALMA_HOME_URL).then((tab) => ({ ok: true, tabId: tab.id }));
    case "SET_SETTINGS":
      return updateSettings(message.settings || message.patch || {});
    case "SET_CORE":
      return updateCore(message.core || {});
    case "SET_CLASS_SETTINGS":
      return updateClassSettings(message.classId, message.settings || message.patch || {});
    case "AUTO_MAP_CREDITS":
      return autoMapCredits();
    case "SET_EXCLUDED_CLASSES":
      return setExcludedClasses(message.classIds);
    case "SET_IB_OVERRIDE":
      return setIbOverride(message.classId, message.value);
    case "RESET_CLASS_SETTINGS":
      return resetClassSettings();
    case "EXPORT_DATA":
      return exportData();
    case "IMPORT_DATA":
      return importData(message.data);
    case "CLEAR_GRADES":
      return clearGrades();
    default:
      return { ok: false, error: "Unknown message type" };
  }
}

/* -------------------------------------------------------------------- */
/* State                                                                 */
/* -------------------------------------------------------------------- */

async function buildState() {
  const stored = await getStorage(STORAGE_KEYS);
  const state = Model.buildState(stored);
  state.credentialsSaved = Boolean(stored.credentials?.username);
  state.statusDetail = stored.statusDetail || "";
  state.error = stored.error || "";
  state.status = stored.status || "idle";
  state.loginRequired = Boolean(stored.loginRequired);
  state.lastSync = stored.lastSync || null;

  const currentYearKey = state.activeYear?.key;
  if (currentYearKey && state.yearSnapshots?.[currentYearKey]) {
    const snapshot = state.yearSnapshots[currentYearKey];
    if (!state.classes?.length) state.classes = snapshot.classes || [];
  }

  updateBadge(state);
  return state;
}

async function updateSettings(patch) {
  const stored = await getStorage(["settings"]);
  const current = Model.normalizeSettings(stored.settings || {});
  const next = sanitizeSettings({ ...current, ...patch });
  await chrome.storage.local.set({ settings: next });
  return { ok: true, state: await buildState() };
}

async function updateCore(corePatch) {
  const stored = await getStorage(["settings"]);
  const current = Model.normalizeSettings(stored.settings || {});
  const core = { ...current.core, ...corePatch };
  const next = sanitizeSettings({ ...current, core });
  await chrome.storage.local.set({ settings: next });
  return { ok: true, state: await buildState() };
}

async function updateClassSettings(classId, patch) {
  if (!classId) return { ok: false, error: "Missing class id." };
  const stored = await getStorage(["classSettings", "excludedClassIds", "ibOverrides"]);
  const classSettings = { ...(stored.classSettings || {}) };
  const hasIncluded = Object.prototype.hasOwnProperty.call(patch, "included");
  const hasProgram = Object.prototype.hasOwnProperty.call(patch, "program");
  const hasCredits = Object.prototype.hasOwnProperty.call(patch, "credits");
  const hasCreditsAuto = Object.prototype.hasOwnProperty.call(patch, "creditsAuto");
  const excludedClassIds = hasIncluded
    ? (stored.excludedClassIds || []).filter((id) => id !== classId)
    : (stored.excludedClassIds || []);
  const ibOverrides = { ...(stored.ibOverrides || {}) };
  if (hasProgram) delete ibOverrides[classId];
  const existing = Model.normalizeClassSettingsEntry(classSettings[classId] || {});
  const next = { ...existing, ...patch };
  if (hasCredits && !hasCreditsAuto) next.creditsAuto = false;
  classSettings[classId] = sanitizeClassSettings(next);
  await chrome.storage.local.set({ classSettings, excludedClassIds, ibOverrides });
  return { ok: true, state: await buildState() };
}

async function autoMapCredits() {
  const stored = await getStorage(["classes", "classSettings"]);
  const classSettings = { ...(stored.classSettings || {}) };
  (stored.classes || []).forEach((entry) => {
    if (Model.isSkippedClass(entry.className)) return;
    const existing = Model.normalizeClassSettingsEntry(classSettings[entry.classId] || {});
    classSettings[entry.classId] = sanitizeClassSettings({
      ...existing,
      creditArea: "auto",
      creditsAuto: true
    });
  });
  await chrome.storage.local.set({ classSettings });
  return { ok: true, state: await buildState() };
}

async function setExcludedClasses(classIds) {
  const ids = Array.isArray(classIds) ? classIds : [];
  const stored = await getStorage(["classSettings", "classes"]);
  const classSettings = { ...(stored.classSettings || {}) };
  const allIds = new Set([...(stored.classes || []).map((entry) => entry.classId), ...Object.keys(classSettings)]);
  allIds.forEach((classId) => {
    classSettings[classId] = Model.normalizeClassSettingsEntry({
      ...(classSettings[classId] || {}),
      included: !ids.includes(classId)
    });
  });
  await chrome.storage.local.set({ classSettings, excludedClassIds: ids });
  return { ok: true, state: await buildState() };
}

async function setIbOverride(classId, value) {
  if (!classId) return { ok: false, error: "Missing class id." };
  const stored = await getStorage(["classSettings", "ibOverrides"]);
  const classSettings = { ...(stored.classSettings || {}) };
  const ibOverrides = { ...(stored.ibOverrides || {}) };
  const existing = Model.normalizeClassSettingsEntry(classSettings[classId] || {});

  if (value === "auto" || value === null || value === undefined) {
    delete ibOverrides[classId];
    classSettings[classId] = { ...existing, program: "auto" };
  } else {
    ibOverrides[classId] = Boolean(value);
    classSettings[classId] = { ...existing, program: value ? "dp" : "school" };
  }

  await chrome.storage.local.set({ classSettings, ibOverrides });
  return { ok: true, state: await buildState() };
}

async function resetClassSettings() {
  await chrome.storage.local.set({
    classSettings: {},
    excludedClassIds: [],
    ibOverrides: {}
  });
  return { ok: true, state: await buildState() };
}

function sanitizeSettings(settings) {
  const base = Model.normalizeSettings(settings);
  const track = Object.values(Model.TRACK).includes(base.track) ? base.track : Model.TRACK.DIPLOMA;
  const gpaPreset = Model.GPA_PRESETS[base.gpaPreset] ? base.gpaPreset : "ib-standard";
  const targetGpa = Model.isFiniteNumber(base.targetGpa) && base.targetGpa > 0 && base.targetGpa <= 4
    ? Model.round(base.targetGpa, 2)
    : null;
  const tok = normalizeCoreGrade(base.core?.tok);
  const ee = normalizeCoreGrade(base.core?.ee);
  const cas = base.core?.cas === true ? true : base.core?.cas === false ? false : null;
  return {
    ...base,
    track,
    gpaPreset,
    targetGpa,
    weightCredits: base.weightCredits !== false,
    compact: Boolean(base.compact),
    core: {
      tok,
      ee,
      cas,
      tokEnabled: base.core?.tokEnabled !== false,
      eeEnabled: base.core?.eeEnabled !== false,
      casEnabled: base.core?.casEnabled !== false
    },
    creditPlan: Model.normalizeCreditPlan(base.creditPlan),
    subjectAliases: Model.normalizeSubjectAliases(base.subjectAliases)
  };
}

function sanitizeClassSettings(settings) {
  const base = Model.normalizeClassSettingsEntry(settings);
  const program = ["auto", ...Object.values(Model.PROGRAM)].includes(base.program) ? base.program : "auto";
  const levelAllowed = program !== Model.PROGRAM.SCHOOL && program !== Model.PROGRAM.MYP;
  const level = levelAllowed && (base.level === "HL" || base.level === "SL") ? base.level : "";
  return {
    ...base,
    program,
    level,
    credits: Model.clamp(Model.toNumber(base.credits) ?? 1, 0.25, 5),
    creditsAuto: base.creditsAuto !== false,
    included: base.included !== false,
    countsForDiploma: base.countsForDiploma !== false
  };
}

function normalizeCoreGrade(value) {
  const clean = String(value || "").toUpperCase();
  return ["A", "B", "C", "D", "E"].includes(clean) ? clean : "";
}

async function exportData() {
  const stored = await getStorage(STORAGE_KEYS.filter((key) => key !== "credentials"));
  return {
    ok: true,
    data: {
      version: Model.VERSION,
      exportedAt: new Date().toISOString(),
      classes: stored.classes || [],
      activeYear: stored.activeYear || null,
      yearSnapshots: stored.yearSnapshots || {},
      yearOrder: stored.yearOrder || [],
      settings: stored.settings || Model.DEFAULT_SETTINGS,
      classSettings: stored.classSettings || {},
      lastSync: stored.lastSync || null
    }
  };
}

async function importData(data) {
  if (!data || typeof data !== "object") {
    return { ok: false, error: "That file is not a valid Alma Gradebook export." };
  }
  const settings = sanitizeSettings(data.settings || {});
  const classSettings = {};
  Object.entries(data.classSettings || {}).forEach(([classId, entry]) => {
    classSettings[classId] = sanitizeClassSettings(entry);
  });
  await chrome.storage.local.set({
    classes: Array.isArray(data.classes) ? data.classes : [],
    activeYear: data.activeYear || null,
    yearSnapshots: data.yearSnapshots && typeof data.yearSnapshots === "object" ? data.yearSnapshots : {},
    yearOrder: Array.isArray(data.yearOrder) ? data.yearOrder : [],
    settings,
    classSettings,
    excludedClassIds: Object.entries(classSettings)
      .filter(([, entry]) => entry.included === false)
      .map(([classId]) => classId),
    lastSync: data.lastSync || null
  });
  return { ok: true, state: await buildState() };
}

async function clearGrades() {
  await chrome.storage.local.set({
    classes: [],
    activeYear: null,
    yearSnapshots: {},
    yearOrder: [],
    lastSync: null,
    status: "idle",
    statusDetail: "",
    error: "",
    loginRequired: false
  });
  return { ok: true, state: await buildState() };
}

/* -------------------------------------------------------------------- */
/* Login                                                                 */
/* -------------------------------------------------------------------- */

async function startLoginFlow() {
  await setStatus("authenticating", "", "Opening Alma");
  const tab = await openOrReuseAlmaTab(ALMA_HOME_URL);
  const credentials = await getCredentials();

  if (!credentials.username || !credentials.password) {
    await setStatus("needs_credentials", "Add Alma credentials in settings first.");
    return { ok: false, error: "Credentials are missing. Open Settings and save them first." };
  }

  try {
    await waitForTabLoad(tab.id);
    await sendToTab(tab.id, { type: "ALMA_LOGIN", credentials });
    await waitForAuthenticated(tab.id);
    await chrome.storage.local.set({ loginRequired: false });
    await setStatus("online", "", "Signed in");
    return { ok: true, state: await buildState() };
  } catch (error) {
    await setStatus("login_failed", error?.message || "Login failed.");
    await chrome.storage.local.set({ loginRequired: true });
    return { ok: false, error: error?.message || "Login failed." };
  }
}

async function waitForAuthenticated(tabId) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < LOGIN_TIMEOUT_MS) {
    await delay(600);
    const session = await sendToTab(tabId, { type: "ALMA_SESSION_STATE" }).catch(() => null);
    if (session && !session.loginRequired) return true;
  }
  throw new Error("Login did not complete before timeout. Check the Alma tab for a passcode prompt.");
}

/* -------------------------------------------------------------------- */
/* Sync                                                                  */
/* -------------------------------------------------------------------- */

async function startSyncFlow() {
  if (activeSync) return activeSync;
  activeSync = runSyncFlow().finally(() => {
    activeSync = null;
  });
  return activeSync;
}

async function startYearCompareFlow() {
  if (activeSync) return activeSync;
  activeSync = runYearCompareFlow().finally(() => {
    activeSync = null;
  });
  return activeSync;
}

async function runSyncFlow() {
  await setStatus("syncing", "", "Opening your schedule");
  const tab = await openOrReuseAlmaTab(ALMA_SCHEDULE_URL);

  try {
    await waitForTabLoad(tab.id);
    await ensureSignedIn(tab.id);
    await navigateTab(tab.id, ALMA_SCHEDULE_URL);
    const snapshot = await scrapeScheduleSnapshot(tab.id);
    const now = new Date().toISOString();
    const snapshotKey = snapshot.year?.key || "current-year";
    const stored = await getStorage(["yearSnapshots", "yearOrder"]);

    const yearSnapshots = {
      ...(stored.yearSnapshots || {}),
      [snapshotKey]: { ...snapshot, syncedAt: now }
    };
    const yearOrder = Model.mergeYearOrder(stored.yearOrder || [], [snapshot.year]);
    const errors = snapshot.errors || [];
    const visibleCount = snapshot.classes.filter((entry) => !Model.isSkippedClass(entry.className)).length;

    await chrome.storage.local.set({
      classes: snapshot.classes,
      activeYear: snapshot.year,
      yearSnapshots,
      yearOrder,
      lastSync: now,
      status: "online",
      statusDetail: buildSyncDetail(visibleCount, errors.length),
      error: "",
      loginRequired: false
    });

    notifyUpdate();
    return { ok: true, state: await buildState(), warnings: errors };
  } catch (error) {
    const isLoginError = /log in|login|session|authenticat/i.test(error?.message || "");
    await chrome.storage.local.set({
      status: isLoginError ? "login_required" : "error",
      statusDetail: "",
      error: error?.message || "Sync failed.",
      loginRequired: isLoginError
    });
    notifyUpdate();
    return { ok: false, error: error?.message || "Sync failed.", state: await buildState() };
  }
}

async function runYearCompareFlow() {
  await setStatus("syncing", "", "Finding school years");
  const tab = await openOrReuseAlmaTab(ALMA_SCHEDULE_URL);

  try {
    await waitForTabLoad(tab.id);
    await ensureSignedIn(tab.id);
    await navigateTab(tab.id, ALMA_SCHEDULE_URL);

    const yearsResponse = await sendToTab(tab.id, { type: "ALMA_DISCOVER_SCHOOL_YEARS" });
    const years = (yearsResponse.years || []).slice(0, MAX_COMPARE_YEARS);
    const activeYear = yearsResponse.activeYear || years.find((year) => year.active) || null;
    const activeLink = years.find((year) => year.key === activeYear?.key) || activeYear;
    const targets = years.length ? years : [activeLink || { key: "current-year", label: "Current year" }];
    const snapshots = {};
    const warnings = [];
    const now = new Date().toISOString();

    for (let index = 0; index < targets.length; index += 1) {
      const year = targets[index];
      await setStatus("syncing", "", `Comparing ${year.label || year.key} (${index + 1}/${targets.length})`);

      try {
        if (year.key !== activeYear?.key && year.url) {
          await chrome.tabs.update(tab.id, { url: year.url, active: false });
          await delay(450);
          await waitForTabLoad(tab.id);
        } else if (year.key !== activeYear?.key) {
          const selected = await sendToTab(tab.id, { type: "ALMA_SELECT_SCHOOL_YEAR", year });
          if (!selected.ok) throw new Error(selected.error || `Could not select ${year.label || year.key}.`);
          await waitForTabLoad(tab.id).catch(() => delay(1200));
        }
        await navigateTab(tab.id, ALMA_SCHEDULE_URL);
        const snapshot = await scrapeScheduleSnapshot(tab.id, year);
        const key = snapshot.year?.key || year.key || `year-${index}`;
        snapshots[key] = { ...snapshot, syncedAt: now };
        if (snapshot.errors?.length) {
          warnings.push(`${snapshot.year?.label || year.label}: ${snapshot.errors.length} class${snapshot.errors.length === 1 ? "" : "es"} incomplete`);
        }
      } catch (error) {
        if (/log in|login|session|authenticat/i.test(error?.message || "")) throw error;
        warnings.push(`${year.label || year.key}: ${error?.message || "could not sync"}`);
      }
    }

    if (activeLink?.url) {
      await chrome.tabs.update(tab.id, { url: activeLink.url, active: false }).catch(() => {});
      await delay(450);
      await waitForTabLoad(tab.id).catch(() => delay(1000));
      await navigateTab(tab.id, ALMA_SCHEDULE_URL).catch(() => {});
    } else if (activeYear?.key) {
      await sendToTab(tab.id, { type: "ALMA_SELECT_SCHOOL_YEAR", year: activeYear }).catch(() => {});
      await waitForTabLoad(tab.id).catch(() => delay(1000));
      await navigateTab(tab.id, ALMA_SCHEDULE_URL).catch(() => {});
    }

    const stored = await getStorage(["classes", "activeYear", "yearSnapshots", "yearOrder"]);
    const mergedSnapshots = { ...(stored.yearSnapshots || {}), ...snapshots };
    const currentKey = activeYear?.key && mergedSnapshots[activeYear.key]
      ? activeYear.key
      : stored.activeYear?.key && mergedSnapshots[stored.activeYear.key]
        ? stored.activeYear.key
        : Object.keys(snapshots)[0];
    const currentSnapshot = mergedSnapshots[currentKey] || {
      classes: stored.classes || [],
      year: stored.activeYear || activeYear
    };

    await chrome.storage.local.set({
      classes: currentSnapshot.classes || stored.classes || [],
      activeYear: currentSnapshot.year || stored.activeYear || activeYear,
      yearSnapshots: mergedSnapshots,
      yearOrder: Model.mergeYearOrder(stored.yearOrder || [], Object.values(mergedSnapshots).map((snapshot) => snapshot.year)),
      lastSync: now,
      status: "online",
      statusDetail: `Compared ${Object.keys(snapshots).length} school year${Object.keys(snapshots).length === 1 ? "" : "s"}`,
      error: "",
      loginRequired: false
    });

    notifyUpdate();
    return { ok: true, state: await buildState(), warnings };
  } catch (error) {
    const isLoginError = /log in|login|session|authenticat/i.test(error?.message || "");
    await chrome.storage.local.set({
      status: isLoginError ? "login_required" : "error",
      statusDetail: "",
      error: error?.message || "Year comparison failed.",
      loginRequired: isLoginError
    });
    notifyUpdate();
    return { ok: false, error: error?.message || "Year comparison failed.", state: await buildState() };
  }
}

async function ensureSignedIn(tabId) {
  const session = await sendToTab(tabId, { type: "ALMA_SESSION_STATE" });
  if (!session.loginRequired) return;
  const login = await startLoginFlow();
  if (!login.ok) throw new Error(login.error || "Alma login failed.");
  await navigateTab(tabId, ALMA_SCHEDULE_URL);
}

async function scrapeScheduleSnapshot(tabId, preferredYear = null) {
  const discovery = await sendToTab(tabId, { type: "ALMA_DISCOVER_CLASSES" });
  if (!discovery.ok) throw new Error(discovery.error || "Could not discover classes.");

  const discoveredClasses = discovery.classes || [];
  if (!discoveredClasses.length) {
    throw new Error("No classes appeared on the Alma schedule. Open Alma once to confirm the page loads.");
  }

  const classes = [];
  const errors = [];
  const year = Model.normalizeYear(discovery.activeYear || preferredYear);

  for (let index = 0; index < discoveredClasses.length; index += 1) {
    const classInfo = discoveredClasses[index];
    await setStatus("syncing", "", `Reading ${classInfo.className} (${index + 1}/${discoveredClasses.length})`);

    try {
      const gradeResponse = await scrapeClassWithRetry(tabId, {
        ...classInfo,
        yearKey: year.key,
        yearLabel: year.label
      });
      classes.push({
        ...classInfo,
        yearKey: year.key,
        yearLabel: year.label,
        ...(gradeResponse.grade || {})
      });
    } catch (error) {
      if (/log in|login|session|authenticat/i.test(error?.message || "")) throw error;
      errors.push({ classId: classInfo.classId, className: classInfo.className, error: error?.message || "Could not read grade" });
      classes.push({
        ...classInfo,
        yearKey: year.key,
        yearLabel: year.label,
        percent: classInfo.schedulePercent ?? null,
        finalMastery: classInfo.scheduleScore ?? null,
        scale: classInfo.scheduleScale || undefined,
        source: "schedule",
        scrapeError: error?.message || "Could not read grade"
      });
    }
  }

  return {
    year,
    classes,
    errors,
    summary: Model.calculateSummary(
      Model.enrichClassList(classes, {}, Model.DEFAULT_SETTINGS),
      Model.DEFAULT_SETTINGS
    )
  };
}

async function scrapeClassWithRetry(tabId, classInfo) {
  const attempts = [SCRAPE_DELAY_MS, RETRY_DELAY_MS];
  let lastError = null;

  for (let attempt = 0; attempt < attempts.length; attempt += 1) {
    await delay(attempts[attempt]);
    try {
      await navigateTab(tabId, classInfo.url);
      const detailSession = await sendToTab(tabId, { type: "ALMA_SESSION_STATE" });
      if (detailSession.loginRequired) {
        throw new Error("Alma session expired. Please log in again.");
      }
      if (detailSession.rateLimited && attempt < attempts.length - 1) continue;

      const gradeResponse = await sendToTab(tabId, {
        type: "ALMA_EXTRACT_CLASS_GRADES",
        classInfo
      });

      if (gradeResponse.ok) return gradeResponse;
      lastError = new Error(gradeResponse.error || "Could not extract Alma class grades.");
      if (!gradeResponse.rateLimited) break;
    } catch (error) {
      lastError = error;
      if (/log in|login|session|authenticat/i.test(error?.message || "")) break;
    }
  }

  throw lastError || new Error("Could not extract Alma class grades.");
}

function buildSyncDetail(classCount, errorCount) {
  if (!classCount) return "No classes found";
  if (errorCount) return `${classCount} classes · ${errorCount} need a refresh`;
  return `${classCount} classes synced`;
}

/* -------------------------------------------------------------------- */
/* Tabs and messaging                                                    */
/* -------------------------------------------------------------------- */

async function openOrReuseAlmaTab(url) {
  const tabs = await chrome.tabs.query({ url: `${ALMA_ORIGIN}/*` });
  const activeAlmaTab = tabs.find((tab) => tab.active) || tabs[0];

  if (activeAlmaTab?.id) {
    await chrome.tabs.update(activeAlmaTab.id, { active: true });
    const current = await chrome.tabs.get(activeAlmaTab.id);
    if (url && current.url !== url) {
      await chrome.tabs.update(activeAlmaTab.id, { url });
    }
    await waitForTabLoad(activeAlmaTab.id);
    return chrome.tabs.get(activeAlmaTab.id);
  }

  const tab = await chrome.tabs.create({ url, active: true });
  await waitForTabLoad(tab.id);
  return chrome.tabs.get(tab.id);
}

async function navigateTab(tabId, url) {
  await chrome.tabs.update(tabId, { url, active: false });
  await waitForTabLoad(tabId, PAGE_LOAD_TIMEOUT_MS, url);
  await ensureContentReady(tabId);
}

async function waitForTabLoad(tabId, timeout = PAGE_LOAD_TIMEOUT_MS, expectedUrl = "") {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeout) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (tab && tab.status === "complete" && (!expectedUrl || samePath(tab.url, expectedUrl))) {
      await ensureContentReady(tabId);
      return tab;
    }
    await delay(200);
  }

  throw new Error("Timed out waiting for Alma to load.");
}

function samePath(actualUrl, expectedUrl) {
  try {
    const actual = new URL(actualUrl);
    const expected = new URL(expectedUrl);
    return actual.origin === expected.origin && actual.pathname === expected.pathname;
  } catch {
    return false;
  }
}

async function ensureContentReady(tabId) {
  try {
    await sendToTab(tabId, { type: "ALMA_PING" }, 3000);
  } catch {
    const [{ result: alreadyLoaded } = {}] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => Boolean(window.__almaGpaContentLoaded)
    });

    if (!alreadyLoaded) {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["content.js"]
      });
    }
    await sendToTab(tabId, { type: "ALMA_PING" }, 3000);
  }
}

function sendToTab(tabId, message, timeout = PAGE_LOAD_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Alma page did not respond.")), timeout);
    chrome.tabs.sendMessage(tabId, message, (response) => {
      clearTimeout(timer);
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve(response || {});
    });
  });
}

async function getCredentials() {
  const { credentials = {} } = await getStorage(["credentials"]);
  return {
    username: credentials.username || "",
    password: credentials.password || ""
  };
}

function getStorage(keys) {
  return chrome.storage.local.get(keys);
}

async function setStatus(status, error = "", detail = "") {
  await chrome.storage.local.set({ status, error, statusDetail: detail });
  notifyUpdate();
}

function notifyUpdate() {
  chrome.runtime.sendMessage({ type: "SYNC_UPDATED" }).catch(() => {});
}

function updateBadge(state) {
  try {
    const gpa = state?.summary?.gpa;
    if (Model.isFiniteNumber(gpa)) {
      chrome.action.setBadgeText({ text: gpa.toFixed(1) });
      chrome.action.setBadgeBackgroundColor({ color: "#1D6FA5" });
    } else {
      chrome.action.setBadgeText({ text: "" });
    }
  } catch {
    // Badge is best-effort; older Chromium builds can reject it.
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
