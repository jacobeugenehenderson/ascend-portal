"use strict";

(function () {
  const SESSION_KEY = "ascend_session_v1";
  const STATE_ATTR = "data-ascend-state";

  // Knobs/config grouped together:
  const SESSION_DEFAULT_DURATION_MINUTES = 8 * 60; // 8 hours
  const POLLING_INTERVAL_MS = 4000; // poll backend for QR-auth handshake

  // Auth + routing knobs (single source of truth)
  const AUTH_ENDPOINT = "https://api.jacobhenderson.studio/auth";
  // Phone page the QR points at. Relative, no leading slash: the portal is also
  // served under jacobhenderson.studio/ascend/, so it resolves against this page.
  const AUTH_PAGE_URL = "auth.html";

  // Each logged-out page makes its own login token (one per terminal, per load).
  // It is replaced after this long, or when the page reloads.
  const LOGIN_TOKEN_LIFETIME_MS = 10 * 60 * 1000; // 10 minutes

  // At or below this width the logged-out page offers "Log in on this phone"
  // instead of a QR. Matches the 767px phone breakpoint in ascend.css.
  const PHONE_LOGIN_QUERY = "(max-width: 767px)";

  // App destinations – always point to the live GitHub Pages workspace
  const ARTSTART_URL =
    "https://ascend.jacobhenderson.studio/artstart/job_intake.html"; // "New job" intake
  const ARTSTART_JOB_URL =
    "https://ascend.jacobhenderson.studio/artstart/assets/artstart.html"; // Existing job view
  const COPYDESK_URL =
    "https://ascend.jacobhenderson.studio/copydesk/frontend/index.html";
  const COPYDESK_JOB_URL =
    "https://ascend.jacobhenderson.studio/copydesk/frontend/job.html";
    
  const CODEDESK_URL =
    "https://ascend.jacobhenderson.studio/codedesk/index.html";
  try { window.CODEDESK_URL = CODEDESK_URL; } catch(_e) {}

  // CodeDesk template manifest (static JSON; hopper templates must read from this)
  // Relative so it works on jacobhenderson.studio/ascend/ (and any mirrored host).
  const CODEDESK_MANIFEST_URL = "codedesk/qr_templates.json";

  // CodeDesk working-file registry key (shared contract with CodeDesk)
  const CODEDESK_STORE_KEY = "codedesk_working_files_v1";

  // Track working files pending deletion to prevent bounce-back from server refresh
  // Persisted to localStorage to survive page refresh
  const PENDING_WF_DELETIONS_KEY = "ascend_pending_wf_deletions_v1";

  function loadPendingWfDeletions_() {
    try {
      const raw = localStorage.getItem(PENDING_WF_DELETIONS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function savePendingWfDeletions_(map) {
    try {
      localStorage.setItem(PENDING_WF_DELETIONS_KEY, JSON.stringify(map || {}));
    } catch (e) {}
  }

  function markWfPendingDeletion_(id) {
    const map = loadPendingWfDeletions_();
    map[id] = Date.now();
    savePendingWfDeletions_(map);
    console.log("[Ascend] Marked WF pending deletion:", id, "Map:", map);
  }

  function isWfPendingDeletion_(id) {
    const map = loadPendingWfDeletions_();
    const result = !!map[id];
    if (result) console.log("[Ascend] WF is pending deletion:", id);
    return result;
  }

  // Legacy in-memory reference for compatibility
  const PENDING_WF_DELETIONS = loadPendingWfDeletions_();

  // FileRoom (output / delivery layer) - now points to Library
  const FILEROOM_URL =
    "https://ascend.jacobhenderson.studio/library/index.html";

  const FILEROOM_API_BASE =
    "https://script.google.com/macros/s/AKfycbyZauMq2R6mIElFnAWVbWRDVgJqT713sT_PTdsixNi9IyZx-a3yiFT7bjk8XE_Fd709/exec";
  try { window.FILEROOM_API_BASE = FILEROOM_API_BASE; } catch(_e) {}
  
  // ArtStart API base – same as art_start.js
  const ARTSTART_API_BASE =
    "https://script.google.com/macros/s/AKfycbwMEAKtnijh5H4JTaPC7Wz75pwAkzHmEH2l9HoCUNLSza-EhyD4xS1sHudV0SpUxIY70A/exec";

  // Copydesk API (hopper parity)
  const COPYDESK_API_BASE =
    "https://script.google.com/macros/s/AKfycbwW7nb_iJiZJBKeUIQtpp_GOY4tnLQidefDyOHqZDpQkfMympH2Ip4kvgv8bE1or9O9/exec";
    let pollingTimer = null;

  // --- URL helper: carry session identity + token into downstream apps ---
  function buildUrlWithUser(baseUrl) {
    if (!baseUrl || String(baseUrl).indexOf("http") !== 0) return baseUrl;

    const session = loadSession();
    const url = new URL(String(baseUrl));

    // propagate portal token if present
    try {
      const t = new URLSearchParams(window.location.search).get("token");
      if (t) url.searchParams.set("token", t);
    } catch (e) {}

    if (session && session.userEmail) url.searchParams.set("user_email", session.userEmail);
    if (session && session.userNameFirst) url.searchParams.set("user_name_first", session.userNameFirst);
    if (session && session.userNameFull) url.searchParams.set("user_name", session.userNameFull);

    return url.toString();
  }  

  function nowTs() {
    return Date.now();
  }

  // --- Time helpers (EOFD Eastern) ---
  // Rule: A due/cutoff DATE remains "in play" through End Of Day Eastern,
  // then rolls to "past due" immediately after.
  const EASTERN_TZ = "America/New_York";

  function easternYmdFromValue_(value) {
    if (!value) return null;
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return null;

      const dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: EASTERN_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });

      const parts = dtf.formatToParts(d);
      const out = {};
      parts.forEach((p) => {
        if (p.type !== "literal") out[p.type] = p.value;
      });

      const y = Number(out.year);
      const m = Number(out.month);
      const day = Number(out.day);
      if (!y || !m || !day) return null;

      return { y, m, d: day };
    } catch (e) {
      return null;
    }
  }

  function tzOffsetMinutesAt_(date, timeZone) {
    // Returns minutes to add to local "wall time" in the zone to reach UTC.
    // Positive means zone is behind UTC (e.g., -0500 => +300 minutes).
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const parts = dtf.formatToParts(date);
    const out = {};
    parts.forEach((p) => {
      if (p.type !== "literal") out[p.type] = p.value;
    });

    const asUtc =
      Date.UTC(
        Number(out.year),
        Number(out.month) - 1,
        Number(out.day),
        Number(out.hour),
        Number(out.minute),
        Number(out.second),
        0
      );

    // If the formatter says the zoned wall time is "asUtc",
    // compare to the actual instant to infer the offset.
    return Math.round((asUtc - date.getTime()) / 60000);
  }

  function zonedWallTimeToUtcMs_(y, m, d, hh, mm, ss, ms, timeZone) {
    // Two-pass conversion to handle DST boundaries without dependencies.
    let guess = Date.UTC(y, m - 1, d, hh, mm, ss, ms);
    let offset = tzOffsetMinutesAt_(new Date(guess), timeZone);
    guess = guess - offset * 60000;
    offset = tzOffsetMinutesAt_(new Date(guess), timeZone);
    return Date.UTC(y, m - 1, d, hh, mm, ss, ms) - offset * 60000;
  }

  function endOfDayEasternMs_(value) {
    const ymd = easternYmdFromValue_(value);
    if (!ymd) return null;

    // Compute start of next day (00:00:00.000 ET), then minus 1 ms.
    const nextDayUtc = zonedWallTimeToUtcMs_(
      ymd.y,
      ymd.m,
      ymd.d + 1,
      0,
      0,
      0,
      0,
      EASTERN_TZ
    );

    return nextDayUtc - 1;
  }

  function isPastEofdEastern_(value, nowMs) {
    const endMs = endOfDayEasternMs_(value);
    if (endMs == null) return false;
    return (nowMs != null ? nowMs : Date.now()) > endMs;
  }

  // --- FileRoom upsert helpers (clock-driven exits) ---
  const FILEROOM_UPSERTED_KEY = "ascend_fileroom_upserted_v1";

  function loadUpsertedMap_() {
    try {
      const raw = localStorage.getItem(FILEROOM_UPSERTED_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveUpsertedMap_(m) {
    try {
      localStorage.setItem(FILEROOM_UPSERTED_KEY, JSON.stringify(m || {}));
    } catch (e) {
      // ignore
    }
  }

  function ascendJobKey_(app, sourceId) {
    return String(app || "").toUpperCase() + ":" + String(sourceId || "");
  }

  // ---- Trash helpers (FileRoom API) ----

  function trashFileRoomJob_(ascendJobKey, callback, title) {
    const session = loadSession();
    if (!session || !session.userEmail) {
      if (callback) callback({ ok: false, error: 'Not logged in' });
      return;
    }

    const callbackName =
      "ascendTrashJobCallback_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000));

    window[callbackName] = function (payload) {
      try {
        if (callback) callback(payload);
      } finally {
        try { delete window[callbackName]; } catch (e) {}
      }
    };

    const url = new URL(FILEROOM_API_BASE);
    url.searchParams.set("action", "trashJob");
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("ascend_job_key", ascendJobKey);
    if (title) url.searchParams.set("title", title);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function restoreFileRoomJob_(ascendJobKey, callback) {
    const session = loadSession();
    if (!session || !session.userEmail) {
      if (callback) callback({ ok: false, error: 'Not logged in' });
      return;
    }

    const callbackName =
      "ascendRestoreJobCallback_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000));

    window[callbackName] = function (payload) {
      try {
        if (callback) callback(payload);
      } finally {
        try { delete window[callbackName]; } catch (e) {}
      }
    };

    const url = new URL(FILEROOM_API_BASE);
    url.searchParams.set("action", "restoreJob");
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("ascend_job_key", ascendJobKey);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  // Restore a dismissed Copydesk job (removes user from dismissed list)
  function restoreCopydeskJob_(jobId, callback) {
    const session = loadSession();
    if (!session || !session.userEmail) {
      if (callback) callback({ ok: false, error: 'Not logged in' });
      return;
    }

    const callbackName =
      "ascendRestoreCopydeskJobCallback_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000));

    window[callbackName] = function (payload) {
      try {
        if (callback) callback(payload);
      } finally {
        try { delete window[callbackName]; } catch (e) {}
      }
    };

    const url = new URL(COPYDESK_API_BASE);
    url.searchParams.set("action", "restoreCopydeskJob");
    url.searchParams.set("jobId", jobId);
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  // Restore a soft-deleted ArtStart job (clears Deleted status)
  function restoreArtStartJob_(jobId, callback) {
    const session = loadSession();
    if (!session || !session.userEmail) {
      if (callback) callback({ ok: false, error: 'Not logged in' });
      return;
    }

    const callbackName =
      "ascendRestoreArtStartJobCallback_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000));

    window[callbackName] = function (payload) {
      try {
        if (callback) callback(payload);
      } finally {
        try { delete window[callbackName]; } catch (e) {}
      }
    };

    const url = new URL(ARTSTART_API_BASE);
    url.searchParams.set("action", "restoreArtStartJob");
    url.searchParams.set("jobId", jobId);
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function requestTrashedJobs_(callback) {
    const session = loadSession();
    if (!session || !session.userEmail) {
      if (callback) callback({ jobs: [] });
      return;
    }

    const callbackName =
      "ascendTrashedJobsCallback_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000));

    window[callbackName] = function (payload) {
      try {
        const jobs = (payload && payload.data && payload.data.jobs) || (payload && payload.jobs) || [];
        if (callback) callback({ jobs: jobs });
      } finally {
        try { delete window[callbackName]; } catch (e) {}
      }
    };

    // Use FileRoom API for unified trash across all apps
    const url = new URL(FILEROOM_API_BASE);
    url.searchParams.set("action", "listTrashedJobsForUser");
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function upsertFileRoomJob_(params) {
    if (!params) return;

    const callbackName =
      "ascendFileRoomUpsertCallback_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000));

    window[callbackName] = function (payload) {
      try {
        // Best-effort; no UI side effects here.
        // eslint-disable-next-line no-unused-vars
        const _ = payload;
      } catch (e) {
        // ignore
      } finally {
        try {
          delete window[callbackName];
        } catch (e2) {
          // ignore
        }
      }
    };

    const url = new URL(FILEROOM_API_BASE);
    url.searchParams.set("action", "upsertJob");
    url.searchParams.set("callback", callbackName);

    Object.keys(params).forEach((k) => {
      if (params[k] == null) return;
      url.searchParams.set(k, String(params[k]));
    });

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function maybeUpsertToFileRoomOnce_(app, sourceId, params) {
    const key = ascendJobKey_(app, sourceId);
    const m = loadUpsertedMap_();
    if (m[key]) return false;
    m[key] = 1;
    saveUpsertedMap_(m);
    upsertFileRoomJob_(params);
    return true;
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed || null;
    } catch (e) {
      console.warn("Ascend: failed to parse session", e);
      return null;
    }
  }

  function saveSession(session) {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  // Returns null when the session is usable, otherwise the reason it isn't
  // (shown to the person on the login screen).
  function sessionProblem(session) {
    if (!session) return "No saved login.";
    if (!session.userEmail) return "Your saved login had no email. Please log in again.";
    if (typeof session.expiresAt !== "number" || !isFinite(session.expiresAt)) {
      return "Your saved login had no expiry time (it was made before logins expired). Please log in again.";
    }
    if (nowTs() >= session.expiresAt) {
      return "Your session expired. Logins last " + sessionDurationLabel() + ". Please log in again.";
    }
    return null;
  }

  function sessionDurationLabel() {
    const m = SESSION_DEFAULT_DURATION_MINUTES;
    if (m % 60 === 0) return (m / 60) + (m === 60 ? " hour" : " hours");
    return m + " minutes";
  }

  function isSessionValid(session) {
    return sessionProblem(session) === null;
  }

  function setAppState(state) {
    document.documentElement.setAttribute(STATE_ATTR, state);
  }

  function updateUserChip(session) {
    const chipLabel = document.getElementById("ascend-user-label");
    const accountLabel = document.getElementById("ascend-account-label");

    const email = session && session.userEmail ? session.userEmail : null;
    const firstName =
      session && session.userNameFirst ? session.userNameFirst : null;
    const fullName =
      session && session.userNameFull ? session.userNameFull : null;

    const label = fullName || firstName || email;

    if (!label) {
      if (chipLabel) chipLabel.textContent = "Not logged in";
      if (accountLabel) accountLabel.textContent = "Not logged in";
      return;
    }

    if (chipLabel) chipLabel.textContent = "Logged in as " + label;
    if (accountLabel) accountLabel.textContent = "";
  }

  function renderSessionStatus(message) {
    const el = document.getElementById("ascend-session-status");
    if (!el) return;
    el.textContent = message;
  }

  function clearArtStartHopper() {
    const lane = document.getElementById("ascend-artstart-list");
    if (!lane) return;
    lane.innerHTML = "";
  }

  function applyLoggedOutUI() {
    setAppState("logged-out");
    renderSessionStatus("");
    // NOTE: Do NOT clear hopper lanes on logout.
    // Keep the last-rendered rows in place so the dashboard doesn't "wipe" visually.
  }

  function applyLoggedInUI(session) {
    setAppState("logged-in");
    updateUserChip(session);
    renderSessionStatus(`Logged in as ${session.userEmail}.`);

    // Immediately paint empty-states so lanes never appear "blank" while JSONP loads/fails.
    renderArtStartHopper([]);
    renderCopydeskHopper([]);
    renderCodeDeskHopper([]); // safe no-op if lane not present yet
    renderFileRoomHopper([]);
    renderTrashLane([]); // trash lane empty-state

    // Refresh hopper lanes for this user
    requestArtStartJobs();
    requestCopydeskJobs();
    requestCodeDeskTemplates(); // templates are static; still refresh on login
    requestFileRoomOutput();
    requestAndRenderTrash(); // load trash items

    // When user returns from a CodeDesk tab, refresh working + output lanes immediately.
    // Guard so we don't add multiple focus listeners across logins.
    if (!window.__ASCEND_FOCUS_REFRESH__) {
      window.__ASCEND_FOCUS_REFRESH__ = true;
      window.addEventListener("focus", () => {
        try { requestCodeDeskTemplates(); } catch (e) {}
        try { requestFileRoomOutput(); } catch (e2) {}
      });
    }
  }

  // ------------------------------------------------------------
  // Login: one fresh token per logged-out page load (per terminal).
  //   Desktop: draw AUTH_PAGE_URL?token=<it> as a QR, poll that token.
  //   Phone:   "Log in on this phone" posts the handshake for its own token
  //            from this page, then polls it here.
  // Nothing is shared between terminals and nothing is reset on load.
  // ------------------------------------------------------------
  let loginToken = null;
  let loginMode = null; // "qr" | "phone"
  let loginTokenTimer = null;
  let phoneSubmitPending = false;
  let sessionExpiryTimer = null;

  function newLoginToken() {
    if (!window.crypto || typeof window.crypto.randomUUID !== "function") {
      throw new Error(
        "This browser can't make a login token (crypto.randomUUID is unavailable; it needs https or localhost)."
      );
    }
    return window.crypto.randomUUID();
  }

  function isPhoneScreen() {
    return window.matchMedia(PHONE_LOGIN_QUERY).matches;
  }

  function showLoginNotice(message, isError) {
    const el = document.getElementById("ascend-login-notice");
    if (!el) throw new Error("Ascend: #ascend-login-notice is missing from the page");
    el.textContent = message;
    el.hidden = false;
    el.classList.toggle("is-error", !!isError);
    if (isError) console.error("[Ascend] " + message);
  }

  function clearLoginNotice() {
    const el = document.getElementById("ascend-login-notice");
    if (!el) return;
    el.textContent = "";
    el.hidden = true;
    el.classList.remove("is-error");
  }

  function stopLogin() {
    if (pollingTimer) {
      clearInterval(pollingTimer);
      pollingTimer = null;
    }
    if (loginTokenTimer) {
      clearTimeout(loginTokenTimer);
      loginTokenTimer = null;
    }
    loginToken = null;
    phoneSubmitPending = false;
  }

  function restartLoginTokenClock() {
    if (loginTokenTimer) clearTimeout(loginTokenTimer);
    loginTokenTimer = setTimeout(function () {
      console.log("[Ascend] Login token reached its lifetime; making a new one.");
      startLogin();
    }, LOGIN_TOKEN_LIFETIME_MS);
  }

  // Draws the QR for this token. Returns false (and says why on screen) if it can't.
  function renderLoginQr(token) {
    const host = document.getElementById("ascend-qr-placeholder");
    if (!host) {
      showLoginNotice("The login QR can't be drawn: #ascend-qr-placeholder is missing.", true);
      return false;
    }
    host.innerHTML = "";
    host.removeAttribute("data-login-url");
    if (typeof window.QRCode !== "function") {
      showLoginNotice(
        "The login QR can't be drawn: assets/vendor/qrcode.min.js didn't load. Reload the page.",
        true
      );
      return false;
    }
    const url = new URL(AUTH_PAGE_URL, window.location.href);
    url.searchParams.set("token", token);
    new window.QRCode(host, {
      text: url.toString(),
      width: 512,
      height: 512,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.M,
    });
    host.setAttribute("data-login-url", url.toString());
    // The library sets a title of the raw text on the host; keep the URL out of hover text.
    host.removeAttribute("title");
    return true;
  }

  function resetPhoneLoginForm() {
    const btn = document.getElementById("ascend-phone-login-submit");
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Log in on this phone";
    }
  }

  // Begin (or restart) the logged-out login flow with a fresh token.
  function startLogin() {
    stopLogin();

    let token;
    try {
      token = newLoginToken();
    } catch (e) {
      showLoginNotice(e.message, true);
      return;
    }
    loginToken = token;
    loginMode = isPhoneScreen() ? "phone" : "qr";
    document.documentElement.setAttribute("data-ascend-login-mode", loginMode);
    console.log("[Ascend] Login token for this page (" + loginMode + "):", token);

    if (loginMode === "qr") {
      if (!renderLoginQr(token)) return; // error is on screen; don't poll a QR nobody can see
      renderSessionStatus("Waiting for login via QR…");
      startPollingForLogin(token);
    } else {
      resetPhoneLoginForm();
      renderSessionStatus("Enter your work email to log in on this phone.");
    }
    restartLoginTokenClock();
  }

  async function submitPhoneLogin(evt) {
    evt.preventDefault();
    const input = document.getElementById("ascend-phone-login-email");
    const btn = document.getElementById("ascend-phone-login-submit");
    if (!input || !btn) {
      showLoginNotice("Phone login form is incomplete on this page.", true);
      return;
    }
    if (phoneSubmitPending) return;

    const token = loginToken;
    if (loginMode !== "phone" || !token) {
      showLoginNotice("This page has no phone login token. Reload and try again.", true);
      return;
    }
    const email = input.value.trim().toLowerCase();
    if (!email) {
      showLoginNotice("Enter your work email.", true);
      return;
    }

    phoneSubmitPending = true;
    btn.disabled = true;
    btn.textContent = "Logging in…";
    clearLoginNotice();
    renderSessionStatus("Linking this phone…");

    let failure = null;
    try {
      const resp = await fetch(AUTH_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token, email: email }),
      });
      let data = null;
      try {
        data = await resp.json();
      } catch (_) {
        data = null;
      }
      if (data && (data.error === "unauthorized_user" || data.status === "denied")) {
        failure = "That email doesn't have access to Ascend.";
      } else if (!resp.ok || !data || data.ok === false) {
        failure =
          data && data.error
            ? "Login failed: " + data.error
            : "Login failed (HTTP " + resp.status + ").";
      }
    } catch (err) {
      failure = "Login failed: " + (err && err.message ? err.message : String(err));
    }

    if (failure) {
      // Don't reuse a token that may now hold a denied/failed row.
      startLogin();
      showLoginNotice(failure, true);
      return;
    }

    // Posted. Poll our own token from here; give it a full lifetime from now.
    restartLoginTokenClock();
    startPollingForLogin(token);
  }

  function startPollingForLogin(token) {
    if (pollingTimer) {
      clearInterval(pollingTimer);
      pollingTimer = null;
    }
    if (!token) throw new Error("Ascend: startPollingForLogin needs a token");

    const waitingMessage =
      loginMode === "phone" ? "Confirming your login…" : "Waiting for login via QR…";

    async function checkOnce() {
      // A newer token replaced this one; this loop is stale.
      if (token !== loginToken) return;
      try {
        const pollUrl =
          AUTH_ENDPOINT +
          "?token=" +
          encodeURIComponent(token) +
          "&_ts=" +
          String(Date.now());

        const resp = await fetch(pollUrl, { method: "GET", cache: "no-store" });

        // Hard HTTP failure (network / 4xx / 5xx)
        if (!resp.ok) {
          console.warn(
            "Ascend: handshake HTTP error",
            resp.status,
            resp.statusText
          );
          return;
        }

        const data = await resp.json();

        if (!data || typeof data !== "object") {
          console.warn("Ascend: unexpected handshake payload", data);
          return;
        }

        if (token !== loginToken) return;

        // --- Normalize legacy / alternate shapes ---

        // If backend returns { ok: true, email: "…" } without status,
        // treat that as a completed login.
        if (data.ok && !data.status) {
          console.log("[Ascend] Normalizing legacy auth payload");
          data.status = "complete";
        }

        // Try multiple possible email fields
        const userEmail =
          data.user_email || data.userEmail || data.email || null;

        const userNameFirst =
          data.user_name_first || data.userNameFirst || null;
        const userNameFull = data.user_name || data.userName || null;

        // Pending / initialized → keep waiting
        if (data.status === "pending" || data.status === "initialized") {
          renderSessionStatus(waitingMessage);
          return;
        }

        // Explicitly denied
        if (data.status === "denied") {
          console.warn("Ascend: phone login denied");
          startLogin();
          showLoginNotice("That login was denied. Try again.", true);
          return;
        }

        // Completed — only for the token this page asked about.
        if (data.status === "complete" && userEmail) {
          if (data.token !== token) {
            console.error(
              "[Ascend] Auth answered for a different token; ignoring.",
              { asked: token, answered: data.token }
            );
            return;
          }

          const createdAt = nowTs();
          const session = {
            userEmail: userEmail,
            userNameFirst: userNameFirst,
            userNameFull: userNameFull,
            keepLoggedIn: true,
            createdAt: createdAt,
            expiresAt: createdAt + SESSION_DEFAULT_DURATION_MINUTES * 60 * 1000,
          };

          stopLogin();
          clearLoginNotice();
          saveSession(session);
          applyLoggedInUI(session);
          scheduleSessionExpiry(session);
          return;
        }

        // Anything else → treat as "no change yet", let the next interval try again
        console.log(
          "Ascend: handshake state not recognized yet; will re-check.",
          data
        );
      } catch (err) {
        console.warn("Ascend: handshake check failed", err);
      }
    }

    // Initial immediate check, then interval polling.
    checkOnce();
    pollingTimer = setInterval(checkOnce, POLLING_INTERVAL_MS);
  }

  // ------------------------------------------------------------
  // Session expiry (SESSION_DEFAULT_DURATION_MINUTES)
  // ------------------------------------------------------------
  function scheduleSessionExpiry(session) {
    if (sessionExpiryTimer) clearTimeout(sessionExpiryTimer);
    const ms = Math.max(0, session.expiresAt - nowTs());
    sessionExpiryTimer = setTimeout(checkSessionStillValid, ms);
  }

  // Ends the session and returns to login, saying why.
  function endSession(reason) {
    if (sessionExpiryTimer) {
      clearTimeout(sessionExpiryTimer);
      sessionExpiryTimer = null;
    }
    saveSession(null);
    applyLoggedOutUI();
    updateUserChip(null);
    startLogin();
    if (reason) showLoginNotice(reason, false);
  }

  function checkSessionStillValid() {
    if (document.documentElement.getAttribute(STATE_ATTR) !== "logged-in") return;
    const problem = sessionProblem(loadSession());
    if (problem) endSession(problem);
  }

  function initSessionWatch() {
    // Timers can be late after sleep; re-check whenever the page comes back.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") checkSessionStillValid();
    });
  }

  function initPhoneLogin() {
    const form = document.getElementById("ascend-phone-login");
    if (form) form.addEventListener("submit", submitPhoneLogin);

    // Crossing the phone breakpoint while logged out switches QR ↔ phone login
    // (with a new token). Not mid-handshake.
    const mq = window.matchMedia(PHONE_LOGIN_QUERY);
    const onChange = function () {
      if (document.documentElement.getAttribute(STATE_ATTR) !== "logged-out") return;
      if (phoneSubmitPending) return;
      const want = mq.matches ? "phone" : "qr";
      if (want !== loginMode) startLogin();
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else mq.addListener(onChange);
  }

    function initLogoutButton() {
      const btn = document.getElementById("ascend-logout-btn");
      if (!btn) return;
      btn.addEventListener("click", () => {
        if (sessionExpiryTimer) {
          clearTimeout(sessionExpiryTimer);
          sessionExpiryTimer = null;
        }
        // Clear the local session (this terminal only)
        saveSession(null);

        // Put the UI back into logged-out mode
        applyLoggedOutUI();
        updateUserChip(null);
        clearLoginNotice();

        // New token, new QR
        startLogin();
      });
    }



  function buildCodeDeskUrl_(mode, extraParams) {
    // Always start from the user-carrying URL (token + user_email + names).
    const base = buildUrlWithUser(CODEDESK_URL);
    const url = new URL(base, window.location.href);

    // Required lifecycle signal: where did CodeDesk come from?
    url.searchParams.set("origin", "ascend");

    // Required lifecycle signal: which creation path?
    // - "new"      => ephemeral (no Hopper artifact)
    // - "template" => persistent working-file (implicit duplication)
    url.searchParams.set("mode", String(mode || "new"));

    // Optional extra params (template ids, parent job keys, etc.)
    if (extraParams && typeof extraParams === "object") {
      Object.keys(extraParams).forEach((k) => {
        const v = extraParams[k];
        if (v == null) return;
        const s = String(v).trim();
        if (!s) return;
        url.searchParams.set(k, s);
      });
    }

    return url.toString();
  }

  function openCodeDeskNew_() {
    const target = buildCodeDeskUrl_("new", {});
    if (!CODEDESK_URL || CODEDESK_URL.indexOf("http") !== 0) {
      alert("[Codedesk] Destination URL not configured yet.");
      return;
    }
    window.open(target, "_blank", "noopener");
  }

  // CodeDesk template-open → "working file creation" seam
function openCodeDeskFromTemplate_(tpl, parentAscendJobKey) {
  const templateId = (tpl && (tpl.id || tpl.template_id || tpl.TemplateId)) || "";
  const tid = String(templateId || "").trim();

  // Make the full template payload available to CodeDesk at open time.
  // (Wiring-only: no schema changes; CodeDesk can read whichever key it already supports.)
  try {
    const payload = JSON.stringify(tpl || {});
    localStorage.setItem("codedesk_template_bootstrap_v1", payload);
    localStorage.setItem("codedesk_template_bootstrap", payload);
    localStorage.setItem("ascend_codedesk_template_bootstrap_v1", payload);
  } catch (e) {}

  const target = buildCodeDeskUrl_("template", {
    template_id: tid,
    templateId: tid,
    template: tid,

    // Optional hint for CodeDesk (harmless if unused).
    bootstrap_key: "codedesk_template_bootstrap_v1",

    parent_ascend_job_key: parentAscendJobKey || ""
  });

  if (!CODEDESK_URL || CODEDESK_URL.indexOf("http") !== 0) {
    alert("[Codedesk] Destination URL not configured yet.");
    return;
  }
  window.open(target, "_blank", "noopener");
}

  // ---- Hopper: CodeDesk templates (manifest-driven) ----

  function renderCodeDeskHopper(items) {
    const lane = document.getElementById("ascend-codedesk-list");
    if (!lane) return;

    lane.innerHTML = "";

    function listWorking_() {
      try {
        const apiList = window.__ASCEND_CODEDESK_WORKING_ITEMS__;
        if (Array.isArray(apiList) && apiList.length) return apiList;

        const list = JSON.parse(localStorage.getItem(CODEDESK_STORE_KEY) || "[]");
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    }

    function deleteWorking_(id) {
      try {
        const dead = String(id);
        // Read directly from localStorage, not listWorking_() which prefers API list
        const raw = localStorage.getItem(CODEDESK_STORE_KEY) || "[]";
        const currentList = JSON.parse(raw);
        const list = (Array.isArray(currentList) ? currentList : []).filter((x) => String(x.id) !== dead);
        localStorage.setItem(CODEDESK_STORE_KEY, JSON.stringify(list));
        console.log("[Ascend] deleteWorking_: removed", dead, "from localStorage, remaining:", list.length);

        // If the deleted file is currently "active" in CodeDesk, clear that pointer too.
        const ACTIVE_KEY = "codedesk_active_working_file_v1";
        const cur = String(localStorage.getItem(ACTIVE_KEY) || "");
        if (cur && cur === dead) localStorage.removeItem(ACTIVE_KEY);
      } catch (e) {
        console.warn("[Ascend] deleteWorking_ error:", e);
      }
    }

    // --------------------------------------------
    // Nuclear delete: manifest + dispatcher (local)
    // --------------------------------------------
    function buildDeletionManifestForWorkingFile_(wf) {
      const wfId = (wf && wf.id) ? String(wf.id) : "";
      const wfName = (wf && wf.name) ? String(wf.name) : "";
      return {
        request_id: "delreq_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 100000)),
        object: {
          kind: "codedesk_working_file",
          id: wfId,
          name: wfName
        },
        policy: {
          mode: "nuclear",
          drive: { action: "trash" }
        },
        targets: {
          client_local: true,
          hopper_db: true,
          fileroom: true,
          drive: true
        }
      };
    }

    function ascendNuke_(manifest, ctx) {
      // ctx is optional metadata (the source row object, etc.)
      try {
        // Phase 1: keep behavior identical to today; just route through the manifest.
        // - working-file X currently deletes local working registry and refreshes the lane.
        if (manifest && manifest.object && manifest.object.kind === "codedesk_working_file") {
          const id = String(manifest.object.id || "");
          if (id) deleteWorking_(id);
          return true;
        }
      } catch (e) {}
      return false;
    }

    // Prefer API-spine working items (FileRoom registry projection), fall back to localStorage.
    let working = [];
    try {
      if (Array.isArray(window.__ASCEND_CODEDESK_WORKING_ITEMS__)) {
        working = window.__ASCEND_CODEDESK_WORKING_ITEMS__;
      } else {
        working = listWorking_();
      }
    } catch (e) {
      working = listWorking_();
    }

    const hasAnything = (working && working.length) || (items && items.length);
    if (!hasAnything) {
      const empty = document.createElement("div");
      empty.className = "ascend-job-list-empty";
      empty.textContent = "";
      lane.appendChild(empty);
      return;
    }

    // ---- WORKING FILES (orange stacked squares + X cancel) ----
    (working || []).forEach((wf) => {
      const wfId = (wf && wf.id) ? String(wf.id) : "";
      const wfName = (wf && wf.name) ? String(wf.name) : "QR Working File";
      if (!wfId) return;

      // Skip items pending deletion (prevents bounce-back from server refresh)
      if (PENDING_WF_DELETIONS[wfId] || isWfPendingDeletion_(wfId)) return;

      const card = document.createElement("div");
      card.className = "ascend-job-card";
      card.dataset.codedesk = "working";
      card.dataset.workingFileId = wfId;

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "ascend-job-card-main";

      const progress = buildHopperProgress_(1);
      progress.classList.add("is-working");
      const dots = progress.querySelectorAll(".ascend-hopper-progress-dot");
      dots.forEach((d) => (d.dataset.step = "1"));

      const textStack = document.createElement("div");
      textStack.className = "ascend-job-card-stack";

      const title = document.createElement("div");
      title.className = "ascend-job-card-title";
      title.textContent = wfName;

      const meta = document.createElement("div");
      meta.className = "ascend-job-card-meta";
      meta.textContent = "WORKING FILE";
      textStack.appendChild(title);
      textStack.appendChild(meta);

      mainBtn.appendChild(progress);
      mainBtn.appendChild(textStack);

      mainBtn.addEventListener("click", () => {
        const target = buildCodeDeskUrl_("working", {
          working_file_id: wfId,
          workingFileId: wfId
        });

        if (!CODEDESK_URL || CODEDESK_URL.indexOf("http") !== 0) {
          alert("[Codedesk] Destination URL not configured yet.");
          return;
        }
        window.open(target, "_blank", "noopener");
      });

      const xBtn = document.createElement("button");
      xBtn.type = "button";
      xBtn.className = "ascend-job-card-delete";
      xBtn.textContent = "×";
      xBtn.setAttribute("aria-label", "Dismiss working file");
      xBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        // Working files have AscendJobKey format: CODEDESK_WF:<id>
        const workingKey = "CODEDESK_WF:" + wfId;

        // Mark as pending deletion to prevent bounce-back from server refresh (persisted)
        markWfPendingDeletion_(wfId);
        PENDING_WF_DELETIONS[wfId] = true;

        // Immediate UI removal for responsiveness
        card.remove();

        // Immediately clean up localStorage and in-memory cache
        const manifest = buildDeletionManifestForWorkingFile_(wf);
        try { ascendNuke_(manifest, { source: "ascend_codedesk_lane", wf: wf }); } catch (_e) {}
        try {
          window.__ASCEND_CODEDESK_WORKING_ITEMS__ = (window.__ASCEND_CODEDESK_WORKING_ITEMS__ || [])
            .filter(function(x) { return String(x.id || "") !== String(wfId); });
        } catch (_e) {}

        // Call trash API - only trashes the working file, outputs stay in FileRoom
        trashFileRoomJob_(workingKey, function(result) {
          // Refresh hoppers
          try { requestFileRoomOutput(); } catch (e) {}
          try { requestAndRenderTrash(); } catch (e) {}
        });
      });

      card.appendChild(mainBtn);
      card.appendChild(xBtn);
      lane.appendChild(card);
    });

    // ---- TEMPLATES (existing behavior) ----
    (items || []).forEach((tpl) => {
      const templateId = (tpl && (tpl.id || tpl.template_id || tpl.TemplateId)) || "";
      const titleText = (tpl && (tpl.name || tpl.title || tpl.label || tpl.Name)) || "QR Template";

      const card = document.createElement("div");
      card.className = "ascend-job-card ascend-codedesk-template";
      card.dataset.codedesk = "template";
      if (templateId) card.dataset.templateId = String(templateId);

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "ascend-job-card-main";

      // Use the existing progress footprint; mark as template so CSS forces all-blue.
      const progress = buildHopperProgress_(3);
      progress.classList.add("is-template");

      const textStack = document.createElement("div");
      textStack.className = "ascend-job-card-stack";

      const title = document.createElement("div");
      title.className = "ascend-job-card-title";
      title.textContent = titleText;

      const meta = document.createElement("div");
      meta.className = "ascend-job-card-meta";
      meta.textContent = "TEMPLATE";
      textStack.appendChild(title);
      textStack.appendChild(meta);

      mainBtn.appendChild(progress);
      mainBtn.appendChild(textStack);

      mainBtn.addEventListener("click", () => {
        // Parent job association is a later wiring step (needs Ascend job context).
        openCodeDeskFromTemplate_(tpl, "");
      });

      const spacerBtn = document.createElement("button");
      spacerBtn.type = "button";
      spacerBtn.className = "ascend-job-card-delete is-spacer";
      spacerBtn.textContent = "×";
      spacerBtn.setAttribute("aria-hidden", "true");
      spacerBtn.tabIndex = -1;

      card.appendChild(mainBtn);
      card.appendChild(spacerBtn);
      lane.appendChild(card);
    });
  }

  function requestCodeDeskTemplates() {
    // Templates are static + global; still only load if logged in (parity with other lanes).
    const session = loadSession();
    if (!session || !session.userEmail) return;

    // If the lane doesn't exist in the shell yet, do nothing.
    const lane = document.getElementById("ascend-codedesk-list");
    if (!lane) return;

    fetch(CODEDESK_MANIFEST_URL, { method: "GET", cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("Manifest HTTP " + r.status);
        return r.json();
      })
      .then((manifest) => {
        // Accept either:
        //  - [ ... ] (raw array)
        //  - { templates: [...] }
        let arr = [];

        if (Array.isArray(manifest)) arr = manifest;
        else if (manifest && Array.isArray(manifest.templates)) arr = manifest.templates;

        window.__ASCEND_CODEDESK_TEMPLATES__ = arr;
        renderCodeDeskHopper(arr);
      })
      .catch((e) => {
        console.warn("Ascend: CodeDesk manifest load failed", e);
        renderCodeDeskHopper([]);
      });
  }

  // ------------------------------------------------------------
  // Live refresh: update CodeDesk hopper when working files change
  // ------------------------------------------------------------
  window.addEventListener("storage", function (e) {
    if (!e) return;

    // Only react to CodeDesk working file updates
    if (e.key === CODEDESK_STORE_KEY) {
      try {
        requestCodeDeskTemplates();
      } catch (err) {
        console.warn("Failed to refresh CodeDesk hopper:", err);
      }
    }
  });

  function initPrimaryButtons() {
    
    const artstartBtn = document.getElementById("ascend-artstart-new");
    if (artstartBtn) {
      artstartBtn.addEventListener("click", () => {
        const target = buildUrlWithUser(ARTSTART_URL);
        if (!ARTSTART_URL) {
          alert("[AdBuilder] Destination URL not configured yet.");
          return;
        }
        window.open(target, "_blank", "noopener");
      });
    }

    const copydeskBtn = document.getElementById("ascend-copydesk-open");
    if (copydeskBtn) {
      copydeskBtn.addEventListener("click", () => {
        const target = buildUrlWithUser(COPYDESK_URL);
        if (!COPYDESK_URL) {
          alert("[Copydesk] Destination URL not configured yet.");
          return;
        }
        window.open(target, "_blank", "noopener");
      });
    }

    const codedeskBtn = document.getElementById("ascend-codedesk-open");
    if (codedeskBtn) {
      codedeskBtn.addEventListener("click", () => {
        if (!CODEDESK_URL || CODEDESK_URL.indexOf("http") !== 0) {
          alert("[Codedesk] Destination URL not configured yet.");
          return;
        }
        openCodeDeskNew_();
      });
    }

    const fileroomBtn = document.getElementById("ascend-fileroom-open");
    if (fileroomBtn) {
      fileroomBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        if (!FILEROOM_URL || FILEROOM_URL.indexOf("http") !== 0) {
          alert("[FlatFile] Destination URL not configured yet.");
          return;
        }
        window.open(FILEROOM_URL, "_blank", "noopener");
      });
    }
  }

  // ---- Hopper: ArtStart job cards ----

  function formatShortDate(value) {
    if (!value) return "";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (e) {
      return "";
    }
  }

  function normalizeStatus_(value) {
    if (value == null) return "";
    return String(value).trim().toLowerCase();
  }

  function buildHopperProgress_(stage) {
    const el = document.createElement("div");
    el.className = "ascend-hopper-progress";
    el.dataset.stage = String(stage || 1);

    for (let i = 1; i <= 3; i++) {
      const dot = document.createElement("span");
      dot.className = "ascend-hopper-progress-dot";
      dot.dataset.step = String(i);
      el.appendChild(dot);
    }
    return el;
  }

  function artStartStageForJob_(job) {
    // Stage 1: job created (default)
    // Stage 2: meeting scheduled (any meeting/touchpoint date present)
    // Stage 3: delivered OR past Materials Due (EOFD Eastern) (exit hopper)
    const status = normalizeStatus_(job && job.Status);

    // Date-driven exit (EOFD Eastern): once Materials Due day has passed,
    // the work window is over and the item must leave the Hopper.
    if (job && job.MaterialsDueDate && isPastEofdEastern_(job.MaterialsDueDate)) {
      return 3;
    }

    // Status-driven exit remains valid.
    if (status === "delivered") return 3;

    const meeting =
      (job && (job.TouchpointMeetingDate || job.MeetingDate || job.MeetingAt)) ||
      "";
    if (meeting) return 2;

    return 1;
  }

  function copydeskItemKind_(job) {
    // Attempt to detect subjobs without inventing schemas.
    const hasLang =
      !!(job && (job.Language || job.Lang || job.LanguageCode || job.Locale));
    const hasParent =
      !!(job && (job.ParentJobId || job.ParentJobID || job.ParentId || job.Parent));
    return hasLang || hasParent ? "subjob" : "job";
  }

  function copydeskStageForJob_(job) {
    const kind = copydeskItemKind_(job);
    const status = normalizeStatus_(job && job.Status);

    if (kind === "subjob") {
      // Translation subjobs returning from fileroom show all 3 lights
      // (handled via is-translation class in CSS, but return 3 for consistency)
      return 3;
    }

    // Copydesk job
    // Stage 1: job created/set up (not yet edited)
    // Stage 2: file has been edited/touched
    // Stage 3: closed OR past Cutoff (EOFD Eastern) (exit hopper)

    // Date-driven exit (EOFD Eastern): once Cutoff day has passed,
    // the committed artifact belongs in FileRoom, not the Hopper.
    if (job && job.Cutoff && isPastEofdEastern_(job.Cutoff)) return 3;

    if (status === "closed") return 3;

    // Check if file has been edited/touched (stage 2)
    const edited = !!(job && (
      job.Edited || job.edited ||
      job.Modified || job.modified ||
      job.Touched || job.touched ||
      job.HasContent || job.hasContent || job.has_content ||
      job.LastEditedAt || job.ModifiedAt || job.EditedAt
    ));
    if (edited) return 2;

    return 1;
  }

  // ---- Hopper: FileRoom output rows ----

    function renderFileRoomHopper(items) {
    const lane = document.getElementById("ascend-fileroom-list");
    if (!lane) return;

    lane.innerHTML = "";

    if (!items || !items.length) {
      const empty = document.createElement("div");
      empty.className = "ascend-job-list-empty";
      empty.textContent = "";
      lane.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const originRaw =
        (item &&
          (item.Origin ||
            item.origin ||
            item.Source ||
            item.source ||
            item.App ||
            item.app ||
            item.Type ||
            item.type ||
            item.Kind ||
            item.kind)) ||
        "";
      const origin = String(originRaw).trim().toLowerCase();

      const isArtStart =
        origin === "artstart" || origin === "art start" || origin === "art";
      const isCopydesk =
        origin === "copydesk" || origin === "copy desk" || origin === "copy";
      const isCodeDesk =
        origin === "codedesk" || origin === "code desk" || origin === "qr";

      const title =
        item.title ||
        item.Title ||
        item.name ||
        item.Name ||
        item.FileName ||
        item.file_name ||
        item.Filename ||
        item.filename ||
        item.AssetName ||
        item.asset_name ||
        item.NordsonJobId ||
        item.AssetId ||
        item.asset_id ||
        item.JobId ||
        item.job_id ||
        "Untitled";

      // Display rules (per your spec):
      // - ArtStart: Name, Publication, SoldAs, Published Date
      // - Copydesk: Name, Revised: {date}
      const publication =
        item.PublicationName || item.Publication || item.PublicationId || "";
      const soldAs = item.SoldAs || item.DeliverableType || item.Deliverable || "";

      const publishedDate = formatShortDate(
        item.PublicationDate || item.PublishDate || item.PublishedAt
      );

      const revisedDate = formatShortDate(
        item.RevisedAt || item.UpdatedAt || item.CreatedAt
      );

      // FileRoom display requirement:
      // Show destination URL text (QR target) alongside thumbnails.
      // IMPORTANT: this is display-only; no job association is inferred.
      const destUrl =
        item.DestinationUrl ||
        item.DestinationURL ||
        item.destination_url ||
        item.dest_url ||
        item.DestUrl ||
        item.TargetUrl ||
        item.target_url ||
        item.Target ||
        item.Link ||
        item.link ||
        "";

      const contextText = isArtStart
        ? [publication, soldAs].filter(Boolean).join(" · ")
        : "";

      const timeText = isArtStart
        ? (publishedDate ? "PUBLISHED " + publishedDate.toUpperCase() : "")
        : (revisedDate ? "REVISED: " + revisedDate.toUpperCase() : "");

      const card = document.createElement("div");
      card.className = "ascend-job-card ascend-fileroom-card";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "ascend-job-card-main";

      // Provenance badge (single gradient field + lettermark)
      const prov = document.createElement("div");
      prov.className = "ascend-job-card-provenance";

      if (isArtStart) prov.className += " is-artstart";
      if (isCopydesk) prov.className += " is-copydesk";
      if (isCodeDesk) prov.className += " is-codedesk";

      const provText = document.createElement("span");
      provText.textContent = isCopydesk ? "C" : (isCodeDesk ? "Q" : "A");
      prov.appendChild(provText);

      const textStack = document.createElement("div");
      textStack.className = "ascend-job-card-stack";

      const titleEl = document.createElement("div");
      titleEl.className = "ascend-job-card-title";
      titleEl.textContent = title;

      const contextEl = document.createElement("div");
      contextEl.className = "ascend-job-card-context";
      contextEl.textContent = contextText;

      const timeEl = document.createElement("div");
      timeEl.className = "ascend-job-card-time";
      timeEl.textContent = timeText;

      const urlEl = document.createElement("div");
      urlEl.className = "ascend-job-card-url";
      urlEl.textContent = destUrl ? String(destUrl) : "";

      textStack.appendChild(titleEl);
      if (contextText) textStack.appendChild(contextEl);
      if (destUrl) textStack.appendChild(urlEl);
      if (timeText) textStack.appendChild(timeEl);

      mainBtn.appendChild(prov);
      mainBtn.appendChild(textStack);

      // Open behavior (if url exists)
      mainBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        const url =
          item.OpenUrl ||
          item.open_url ||
          item.Url ||
          item.url ||
          item.URL ||
          item.FileUrl ||
          item.file_url ||
          item.PreviewUrl ||
          item.preview_url ||
          "";
        if (url && String(url).indexOf("http") === 0) {
          window.open(String(url), "_blank", "noopener");
        }
      });

      // Delete row “x” (best-effort; removes from UI immediately)
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "ascend-job-card-delete";
      deleteBtn.textContent = "×";
      deleteBtn.setAttribute("aria-label", "Remove row");

      deleteBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();

        // Get the AscendJobKey for this item
        const ascendJobKey = item.AscendJobKey || item.ascend_job_key || "";

        if (!ascendJobKey) {
          // Fallback: immediate UI removal if no key (legacy behavior)
          card.remove();
          return;
        }

        // Check if this is a CodeDesk output with an active working file
        const itemApp = String(item.App || item.app || "").toLowerCase();
        const sourceId = item.SourceId || item.sourceId || item.source_id || "";

        if (itemApp === "codedesk" && sourceId) {
          // Check if working file still exists (not trashed or pending deletion)
          const workingFiles = window.__ASCEND_CODEDESK_WORKING_ITEMS__ || [];
          const hasActiveWorking = workingFiles.some(function(wf) {
            const wfId = String(wf.id || "");
            // Skip if this working file is pending deletion
            if (PENDING_WF_DELETIONS[wfId] || isWfPendingDeletion_(wfId)) return false;
            return wfId === String(sourceId);
          });

          if (hasActiveWorking) {
            alert("Can't trash this output while its working file is still active. Trash the working file first.");
            return;
          }
        }

        // Immediate UI removal for responsiveness
        card.remove();

        // Call trash API
        trashFileRoomJob_(ascendJobKey, function(result) {
          // Refresh the hopper to ensure consistency
          try { requestFileRoomOutput(); } catch (e) {}
          try { requestAndRenderTrash(); } catch (e) {}
        });
      });

      card.appendChild(mainBtn);
      card.appendChild(deleteBtn);
      lane.appendChild(card);
    });
  }

  // ---- Trash Modal ----

  function openTrashModal_() {
    console.log("[Ascend] openTrashModal_ called");
    const modal = document.getElementById("ascend-trash-modal");
    console.log("[Ascend] modal element=", modal);
    if (!modal) return;

    modal.style.display = "block";
    modal.setAttribute("aria-hidden", "false");

    requestAndRenderTrash();
  }

  function closeTrashModal_() {
    const modal = document.getElementById("ascend-trash-modal");
    if (!modal) return;

    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");
  }

  function updateTrashCount_(count) {
    const countEl = document.getElementById("ascend-trash-count");
    if (!countEl) return;

    if (count > 0) {
      countEl.textContent = String(count);
    } else {
      countEl.textContent = "";
    }
  }

  function renderTrashLane(jobs) {
    const lane = document.getElementById("ascend-trash-list");
    if (!lane) return;

    lane.innerHTML = "";

    // Update count badge on trigger button
    updateTrashCount_(jobs ? jobs.length : 0);

    if (!jobs || !jobs.length) {
      const empty = document.createElement("div");
      empty.className = "ascend-job-list-empty";
      empty.textContent = "Trash is empty";
      lane.appendChild(empty);
      return;
    }

    jobs.forEach((item) => {
      const originRaw = item.App || item.app || "";
      const origin = String(originRaw).trim().toLowerCase();

      const isArtStart = origin === "artstart";
      const isCopydesk = origin === "copydesk";
      const isCodeDesk = origin === "codedesk";

      const title = item.Title || item.title || item.JobName || item.Name || item.name || "Untitled";
      const trashedAt = item.TrashedAt || item.trashed_at || "";
      const trashedDate = trashedAt ? formatShortDate(trashedAt) : "";

      const card = document.createElement("div");
      card.className = "ascend-job-card ascend-trash-card";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "ascend-job-card-main";

      // Provenance badge
      const prov = document.createElement("div");
      prov.className = "ascend-job-card-provenance is-trashed";
      if (isArtStart) prov.className += " is-artstart";
      if (isCopydesk) prov.className += " is-copydesk";
      if (isCodeDesk) prov.className += " is-codedesk";

      const provText = document.createElement("span");
      provText.textContent = isCopydesk ? "C" : (isCodeDesk ? "Q" : "A");
      prov.appendChild(provText);

      const textStack = document.createElement("div");
      textStack.className = "ascend-job-card-stack";

      const titleEl = document.createElement("div");
      titleEl.className = "ascend-job-card-title";
      titleEl.textContent = title;

      const timeEl = document.createElement("div");
      timeEl.className = "ascend-job-card-time";
      timeEl.textContent = trashedDate ? "TRASHED " + trashedDate.toUpperCase() : "";

      textStack.appendChild(titleEl);
      if (timeEl.textContent) textStack.appendChild(timeEl);

      mainBtn.appendChild(prov);
      mainBtn.appendChild(textStack);

      // Open behavior (if url exists)
      mainBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        const url = item.OpenUrl || item.open_url || "";
        if (url && String(url).indexOf("http") === 0) {
          window.open(String(url), "_blank", "noopener");
        }
      });

      // Restore button (↩)
      const restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "ascend-job-card-restore";
      restoreBtn.textContent = "↩";
      restoreBtn.setAttribute("aria-label", "Restore from trash");
      restoreBtn.title = "Restore";

      restoreBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();

        const ascendJobKey = item.AscendJobKey || item.ascend_job_key || "";
        if (!ascendJobKey) return;

        // Immediate UI removal for responsiveness
        card.remove();

        // Restore in FileRoom (central trash)
        restoreFileRoomJob_(ascendJobKey, function(result) {
          // Refresh trash
          requestTrashedJobs_(function(data) {
            renderTrashLane(data.jobs || []);
          });
          // Refresh all app hoppers
          try { requestCopydeskJobs(); } catch (e) {}
          try { requestArtStartJobs(); } catch (e) {}
          // Must call requestFileRoomOutput() to refresh working items from server,
          // not just renderCodeDeskHopper() which uses cached data
          try { requestFileRoomOutput(); } catch (e) {}
        });

        // Also restore in Copydesk if it's a Copydesk job (clears DismissedByCsv)
        if (isCopydesk && ascendJobKey.startsWith("COPYDESK:")) {
          const copydeskJobId = ascendJobKey.replace("COPYDESK:", "");
          restoreCopydeskJob_(copydeskJobId, function() {});
        }

        // Also restore in ArtStart if it's an ArtStart job (clears Deleted status)
        if (ascendJobKey.startsWith("ARTSTART:")) {
          const artStartJobId = ascendJobKey.replace("ARTSTART:", "");
          restoreArtStartJob_(artStartJobId, function() {});
        }
      });

      card.appendChild(mainBtn);
      card.appendChild(restoreBtn);
      lane.appendChild(card);
    });
  }

  function requestAndRenderTrash() {
    requestTrashedJobs_(function(data) {
      renderTrashLane(data.jobs || []);
    });
  }

  // ---- Hopper: Copydesk docs ----

  function renderCopydeskHopper(jobs) {
    const lane = document.getElementById("ascend-copydesk-list");
    if (!lane) return;

    lane.innerHTML = "";

    // Filter out stage 3 jobs UNLESS they are open translation subjobs
    const visible = (jobs || []).filter((job) => {
      const stage = copydeskStageForJob_(job);
      if (stage !== 3) return true;
      // Keep open translation subjobs in the hopper (they show all 3 lights but stay visible)
      const isTranslation = !!(job && (job.IsTranslation || job.Lang || job.Language));
      const status = normalizeStatus_(job && job.Status);
      return isTranslation && status === "open";
    });

    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "ascend-job-list-empty";
      empty.textContent = "";
      lane.appendChild(empty);
      return;
    }

    visible.forEach((job) => {
      const stage = copydeskStageForJob_(job);
      const kind = copydeskItemKind_(job);
      const isTranslation = !!(job && (job.IsTranslation || job.Lang || job.Language));

      const card = document.createElement("div");
      card.className = "ascend-job-card";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "ascend-job-card-main";

      const progress = buildHopperProgress_(stage);

      // Translation subjobs get all three lights lit
      if (isTranslation) {
        progress.classList.add("is-translation");
      }

      // Wrap progress (and optional langMark) in a container for grid layout
      const progressCell = document.createElement("div");
      progressCell.className = "ascend-hopper-progress-cell";
      progressCell.appendChild(progress);

      if (isTranslation) {
        const langCode = job.Lang || job.Language || job.LanguageCode || job.Locale || "";
        if (langCode) {
          const langMark = document.createElement("span");
          langMark.className = "ascend-lang-mark";
          langMark.textContent = langCode.toUpperCase();
          progressCell.appendChild(langMark);
        }
      }

      const textStack = document.createElement("div");
      textStack.className = "ascend-job-card-stack";

      const title = document.createElement("div");
      title.className = "ascend-job-card-title";
      // Strip bracketed language suffix from title (e.g., "Job Name [IT]" -> "Job Name")
      let titleText = job.JobName || job.JobId || "Untitled doc";
      if (isTranslation) {
        titleText = titleText.replace(/\s*\[[A-Z]{2,3}\]\s*$/i, "").trim();
      }
      title.textContent = titleText;

      textStack.appendChild(title);

      // Translation jobs: only show status, language code, and job name (no cutoff row)
      if (!isTranslation) {
        const time = document.createElement("div");
        time.className = "ascend-job-card-time";
        const cutoffPretty = formatShortDate(job.Cutoff);
        time.textContent = cutoffPretty ? "CUTOFF: " + cutoffPretty.toUpperCase() : "";
        if (time.textContent) textStack.appendChild(time);
      }

      mainBtn.appendChild(progressCell);
      mainBtn.appendChild(textStack);

      mainBtn.addEventListener("click", () => {
        let url;
        if (isTranslation) {
          // Translation subjobs open in subjob.html with the parent job ID and lang
          const parentId = job.ParentJobId || job.ParentJobID || job.ParentId || "";
          const langCode = job.Lang || job.Language || job.LanguageCode || job.Locale || "";
          // Use the base URL to construct the subjob URL
          const baseUrl = COPYDESK_JOB_URL.replace(/job\.html.*$/, "");
          url = baseUrl + "subjob.html?jobid=" + encodeURIComponent(parentId) + "&lang=" + encodeURIComponent(langCode);
        } else {
          url = COPYDESK_JOB_URL + "?jobid=" + encodeURIComponent(job.JobId || "");
        }
        const target = buildUrlWithUser(url);
        window.open(target, "_blank", "noopener");
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "ascend-job-card-delete";
      deleteBtn.setAttribute("aria-label", "Remove doc from dashboard");
      deleteBtn.textContent = "×";

      deleteBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        try { evt.stopImmediatePropagation(); } catch (e) {}

        // Immediate UI removal
        card.remove();

        // Dismiss from copydesk hopper DB (marks as dismissed for this user)
        dismissCopydeskJob(job.JobId);

        // Also add to FileRoom trash for restore capability
        const ascendJobKey = "COPYDESK:" + (job.JobId || "");
        trashFileRoomJob_(ascendJobKey, function() {
          try { requestAndRenderTrash(); } catch (e) {}
        });
      });

      card.appendChild(mainBtn);
      card.appendChild(deleteBtn);
      lane.appendChild(card);
    });
  }

  function requestCopydeskJobs() {
    const session = loadSession();
    if (!session || !session.userEmail) return;

    const callbackName = "ascendCopydeskJobsCallback";

    window[callbackName] = function (payload) {
      try {
        const jobs = payload && payload.jobs ? payload.jobs : [];
        const session2 = loadSession();
        const nowMs = Date.now();

        const inPlay = [];
        for (let i = 0; i < jobs.length; i++) {
          const job = jobs[i];

          // Clock-driven exit: once Cutoff day has passed (EOFD Eastern),
          // OR the job is explicitly closed,
          // the job leaves Copydesk lane and appears in FileRoom.
          // EXCEPTION: Open translation subjobs stay in the hopper (they're active work).
          const statusCd = normalizeStatus_(job && job.Status);
          const isClosedCd = (statusCd === "closed");
          const isTranslationJob = !!(job && (job.IsTranslation || job.Lang || job.Language));
          const isOpenTranslation = isTranslationJob && statusCd === "open";

          // Keep open translation subjobs in the hopper
          if (isOpenTranslation) {
            inPlay.push(job);
            continue;
          }

          if (isClosedCd || (job && job.Cutoff && isPastEofdEastern_(job.Cutoff, nowMs))) {
            const sourceId = job.JobId || "";
            const title =
              job.JobName ||
              job.Name ||
              job.Title ||
              job.DocumentName ||
              job.NordsonJobId ||
              job.AscendJobId ||
              job.JobId ||
              "Untitled job";

            const subtitleParts = [];
            if (job.PublicationName) subtitleParts.push(job.PublicationName);
            if (job.SoldAs) subtitleParts.push(job.SoldAs);
            const subtitle = subtitleParts.join(" · ");

            const openUrlRaw =
              COPYDESK_JOB_URL + "?jobid=" + encodeURIComponent(job.JobId || "");
            const openUrl = buildUrlWithUser(openUrlRaw);

            maybeUpsertToFileRoomOnce_("copydesk", sourceId, {
              app: "copydesk",
              kind: "output",
              source_id: sourceId,
              title: title,
              subtitle: subtitle,
              open_url: openUrl,
              owner_email: (session2 && session2.userEmail) ? session2.userEmail : ""
            });

            // Do not show in Copydesk lane once it has exited.
            continue;
          }

          inPlay.push(job);
        }

        renderCopydeskHopper(inPlay);

        // Optional: refresh FileRoom lane sooner after upserts.
        requestFileRoomOutput();
      } catch (e) {
        console.warn("Ascend: error in Copydesk jobs callback", e);
        renderCopydeskHopper([]);
      }
    };

    const url = new URL(COPYDESK_API_BASE);
    url.searchParams.set("action", "listCopydeskJobsForUser");
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("limit", "50");
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function dismissCopydeskJob(jobId) {
    const session = loadSession();
    if (!session || !session.userEmail) return;
    if (!jobId) return;

    const callbackName = "ascendDismissCopydeskJobCallback_" + Date.now();

    window[callbackName] = function (payload) {
      // No refresh - UI already updated, trust the dismiss worked
      try { delete window[callbackName]; } catch (e) {}
    };

    const url = new URL(COPYDESK_API_BASE);
    url.searchParams.set("action", "dismissCopydeskJob");
    url.searchParams.set("jobId", jobId);
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

    function renderArtStartHopper(jobs) {
    const lane = document.getElementById("ascend-artstart-list");
    if (!lane) return;

    lane.innerHTML = "";

    const visible = (jobs || []).filter((job) => artStartStageForJob_(job) !== 3);

    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "ascend-job-list-empty";
      empty.textContent = "";
      lane.appendChild(empty);
      return;
    }

    visible.forEach((job) => {
      const stage = artStartStageForJob_(job);

      const card = document.createElement("div");
      card.className = "ascend-job-card";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "ascend-job-card-main";

      const progress = buildHopperProgress_(stage);

      const textStack = document.createElement("div");
      textStack.className = "ascend-job-card-stack";

      const title = document.createElement("div");
      title.className = "ascend-job-card-title";
      title.textContent = job.NordsonJobId || job.AscendJobId || "Untitled job";

      const context = document.createElement("div");
      context.className = "ascend-job-card-context";

      const contextParts = [];
      if (job.PublicationName) contextParts.push(job.PublicationName);
      if (job.SoldAs) contextParts.push(job.SoldAs);
      context.textContent = contextParts.join(", ");

      const time = document.createElement("div");
      time.className = "ascend-job-card-time";

      const parts = [];
      const materialsDue = formatShortDate(job.MaterialsDueDate);
      const publishDate = formatShortDate(job.PublicationDate);

      if (materialsDue) parts.push("Materials Due " + materialsDue);
      if (publishDate) parts.push("Publish " + publishDate);

      time.textContent = parts.join(" · ");

      textStack.appendChild(title);
      if (context.textContent) textStack.appendChild(context);
      if (time.textContent) textStack.appendChild(time);

      mainBtn.appendChild(progress);
      mainBtn.appendChild(textStack);

      mainBtn.addEventListener("click", () => {
        const url =
          ARTSTART_JOB_URL + "?jobid=" + encodeURIComponent(job.AscendJobId || "");
        const target = buildUrlWithUser(url);
        window.open(target, "_blank", "noopener");
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "ascend-job-card-delete";
      deleteBtn.setAttribute("aria-label", "Remove job from dashboard");
      deleteBtn.textContent = "×";

      deleteBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        try { evt.stopImmediatePropagation(); } catch (e) {}
        deleteArtStartJob(job.AscendJobId, job.NordsonJobId || job.AscendJobId || "");
      });

      card.appendChild(mainBtn);
      card.appendChild(deleteBtn);
      lane.appendChild(card);
    });
  }

  function requestArtStartJobs() {
    const session = loadSession();
    if (!session || !session.userEmail) {
      // NOTE: Do NOT clear hopper lanes when logged out / session missing.
      return;
    }

    const callbackName = "ascendArtStartJobsCallback";

    // JSONP callback: must be on window
    window[callbackName] = function (payload) {
      try {
        const jobs = payload && payload.jobs ? payload.jobs : [];
        const session2 = loadSession();
        const nowMs = Date.now();

        const inPlay = [];
        for (let i = 0; i < jobs.length; i++) {
          const job = jobs[i];

          // Clock-driven exit: once MaterialsDueDate day has passed (EOFD Eastern),
          // the job leaves ArtStart lane and appears in FileRoom.
          if (job && job.MaterialsDueDate && isPastEofdEastern_(job.MaterialsDueDate, nowMs)) {
            const sourceId = job.AscendJobId || "";
            const title = job.NordsonJobId || job.AscendJobId || "Untitled job";

            const subtitleParts = [];
            if (job.PublicationName) subtitleParts.push(job.PublicationName);
            if (job.DeliverableType) subtitleParts.push(job.DeliverableType);
            const subtitle = subtitleParts.join(" · ");

            const openUrlRaw =
              ARTSTART_JOB_URL + "?jobid=" + encodeURIComponent(job.AscendJobId || "");
            const openUrl = buildUrlWithUser(openUrlRaw);

            maybeUpsertToFileRoomOnce_("artstart", sourceId, {
              app: "artstart",
              source_id: sourceId,
              title: title,
              subtitle: subtitle,
              open_url: openUrl,
              owner_email: (session2 && session2.userEmail) ? session2.userEmail : ""
            });

            // Do not show in ArtStart lane once it has exited.
            continue;
          }

          inPlay.push(job);
        }

        renderArtStartHopper(inPlay);

        // Optional: refresh FileRoom lane sooner after upserts.
        requestFileRoomOutput();
      } catch (e) {
        console.warn("Ascend: error in ArtStart jobs callback", e);
      }
    };

    const url = new URL(ARTSTART_API_BASE);
    url.searchParams.set("action", "listArtStartJobsForUser");
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("limit", "50");
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function requestFileRoomOutput() {
    const session = loadSession();
    if (!session || !session.userEmail) {
      // NOTE: Do NOT clear hopper lanes when logged out / session missing.
      return;
    }

    const callbackName = "ascendFileRoomOutputCallback";

    window[callbackName] = function (payload) {
      try {
        // Accept either {items:[...]} or {assets:[...]} or {deliverables:[...]} or {jobs:[...]}
        // OR FileRoom Registry v0 shape: { data: { jobs:[...] } }
        const items =
          (payload && payload.items) ||
          (payload && payload.assets) ||
          (payload && payload.deliverables) ||
          (payload && payload.jobs) ||
          (payload && payload.data && payload.data.jobs) ||
          [];

        // API spine: CodeDesk working files live in the FileRoom registry.
        try {
          window.__ASCEND_CODEDESK_WORKING_ITEMS__ = (items || [])
            .filter((j) => {
              const app = String((j && (j.App || j.app)) || "").toLowerCase();
              const kind = String((j && (j.Kind || j.kind)) || "").toLowerCase();

              // Back-compat: accept alternate fields used by earlier rows.
              const assetType = String((j && (j.AssetType || j.asset_type || j.assetType)) || "").toLowerCase();
              const indicator = String((j && (j.Indicator || j.indicator)) || "").toLowerCase();

              const isWorking =
                kind === "working" ||
                assetType === "working" ||
                indicator === "working_orange_stack";

              return app === "codedesk" && isWorking;
            })
            .map((j) => {
              const id = String((j && (j.SourceId || j.sourceId || j.Id || j.id)) || "").trim();
              const name = String((j && (j.Title || j.title || j.Name || j.name)) || "QR Working File");
              const templateId = String((j && (j.TemplateId || j.template_id || j.templateId)) || "").trim();

              return {
                id: id,
                name: name,
                kind: "working",
                indicator: "working_orange_stack",
                template_id: templateId
              };
            })
            .filter((x) => x && x.id)
            .filter((x) => {
              const dominated = PENDING_WF_DELETIONS[x.id] || isWfPendingDeletion_(x.id);
              if (dominated) console.log("[Ascend] Filtering out pending deletion from server data:", x.id);
              return !dominated;
            });
        } catch (e) {
          window.__ASCEND_CODEDESK_WORKING_ITEMS__ = [];
        }

        // Back-compat: if Kind isn't present, keep showing everything in FileRoom.
        let fileRoomItems = items || [];
        try {
          const anyKind = (items || []).some((j) => String((j && (j.Kind || j.kind)) || "").trim());
          if (anyKind) {
            fileRoomItems = (items || []).filter((j) => {
              const kind = String((j && (j.Kind || j.kind)) || "").toLowerCase();
              return kind === "output";
            });
          }
        } catch (e) {}

        renderFileRoomHopper(fileRoomItems);

        // Repaint CodeDesk lane using the latest cached templates + the working items we just fetched.
        try {
          renderCodeDeskHopper(window.__ASCEND_CODEDESK_TEMPLATES__ || []);
        } catch (e) {}
      } catch (e) {
        console.warn("Ascend: error in FileRoom output callback", e);
      }
    };

    const url = new URL(FILEROOM_API_BASE);
    // FileRoom Registry v0
    url.searchParams.set("action", "listJobsForUser");
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("limit", "5000");
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function deleteArtStartJob(jobId, jobTitle) {
    const session = loadSession();
    if (!session || !session.userEmail) {
      alert("Please log in again before removing jobs.");
      return;
    }
    if (!jobId) return;

    const callbackName = "ascendDeleteArtStartJobCallback";

    window[callbackName] = function (payload) {
      if (!payload || payload.success === false) {
        console.warn("Ascend: deleteArtStartJob failed", payload);
      }
      // In all cases, refresh the list so the UI stays in sync
      requestArtStartJobs();

      // Also add to FileRoom trash for restore capability
      const ascendJobKey = "ARTSTART:" + (jobId || "");
      trashFileRoomJob_(ascendJobKey, function() {
        try { requestAndRenderTrash(); } catch (e) {}
      }, jobTitle || "");
    };

    const url = new URL(ARTSTART_API_BASE);
    url.searchParams.set("action", "deleteArtStartJob");
    url.searchParams.set("jobId", jobId);
    url.searchParams.set("user_email", session.userEmail);
    url.searchParams.set("callback", callbackName);

    const script = document.createElement("script");
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

    // ---- Debug hooks (safe, read-only) ----
  window.AscendDebug = window.AscendDebug || {};
  window.AscendDebug.requestArtStartJobs = requestArtStartJobs;
  window.AscendDebug.requestCopydeskJobs = requestCopydeskJobs;

  // Expose APIs and helpers for calendar.js
  window.AscendConfig = {
    ARTSTART_API_BASE: ARTSTART_API_BASE,
    COPYDESK_API_BASE: COPYDESK_API_BASE,
    ARTSTART_JOB_URL: ARTSTART_JOB_URL,
    COPYDESK_JOB_URL: COPYDESK_JOB_URL,
    buildUrlWithUser: buildUrlWithUser,
    loadSession: loadSession,
    artStartStageForJob: artStartStageForJob_,
    copydeskStageForJob: copydeskStageForJob_
  };
  window.AscendDebug.requestFileRoomOutput = requestFileRoomOutput;
  window.AscendDebug.requestCodeDeskTemplates = requestCodeDeskTemplates;
  window.AscendDebug.requestAndRenderTrash = requestAndRenderTrash;
  window.AscendDebug.trashFileRoomJob = trashFileRoomJob_;
  window.AscendDebug.restoreFileRoomJob = restoreFileRoomJob_;
  window.AscendDebug.restoreCopydeskJob = restoreCopydeskJob_;
  window.AscendDebug.openTrashModal = openTrashModal_;
  window.AscendDebug.closeTrashModal = closeTrashModal_;
  window.AscendDebug.CODEDESK_MANIFEST_URL = CODEDESK_MANIFEST_URL;
  window.AscendDebug.loadSession = loadSession;
  window.AscendDebug.getPendingDeletions = loadPendingWfDeletions_;
  window.AscendDebug.clearPendingDeletions = function() {
    localStorage.removeItem(PENDING_WF_DELETIONS_KEY);
    console.log("[Ascend] Cleared pending deletions");
  };

  function initTrashModal() {
    const trigger = document.getElementById("ascend-trash-trigger");
    const closeBtn = document.getElementById("ascend-trash-modal-close");
    const backdrop = document.getElementById("ascend-trash-modal-backdrop");

    console.log("[Ascend] initTrashModal: trigger=", trigger, "closeBtn=", closeBtn);

    if (trigger) {
      trigger.addEventListener("click", function (evt) {
        evt.preventDefault();
        evt.stopPropagation();
        console.log("[Ascend] Trash trigger clicked");
        openTrashModal_();
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closeTrashModal_();
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", function (evt) {
        const t = evt.target;
        if (t && t.getAttribute && t.getAttribute("data-modal-close") === "1") {
          closeTrashModal_();
        }
      });
    }
  }

    // ---- bootstrap ----

  function bootstrap() {
    initLogoutButton();
    initPhoneLogin();
    initSessionWatch();
    initPrimaryButtons();
    initTrashModal();
    // Calendar trigger handled by calendar.js

    const existing = loadSession();
    const problem = existing ? sessionProblem(existing) : null;
    if (existing && !problem) {
      applyLoggedInUI(existing);
      scheduleSessionExpiry(existing);
    } else if (existing) {
      // A saved session that can't be used (expired, or made before expiry
      // existed): back to login, saying why.
      endSession(problem);
    } else {
      // Nobody logged in: fresh token, QR (or phone login), and poll it.
      applyLoggedOutUI();
      startLogin();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();