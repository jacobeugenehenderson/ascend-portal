// art_start.js
// Vanilla JS behavior for ArtStart Job View

(function () {
  'use strict';

// ---- Feature flags (intentionally boring, default-off) ----
// Feature flags (intentionally boring, default-off)
// Allow hard override from window if ascend.js (or console) sets it.
var ARTSTART_ENABLE_DAVE_STATUS = (window.ARTSTART_ENABLE_DAVE_STATUS === true) ? true : false;

var ARTSTART_API_BASE = window.ARTSTART_API_BASE || 'https://script.google.com/macros/s/AKfycbwMEAKtnijh5H4JTaPC7Wz75pwAkzHmEH2l9HoCUNLSza-EhyD4xS1sHudV0SpUxIY70A/exec';

function getJobIdFromQuery() {
  var params = new URLSearchParams(window.location.search || '');
  // accept both spellings
  return params.get('jobid') || params.get('jobId');
  }

  // Expose helper for later (non-IIFE) boot code.
  window.getJobIdFromQuery = window.getJobIdFromQuery || getJobIdFromQuery;

  

// Optional shared config (if ../../assets/ascend.js exposes these, we use them; otherwise we fail loudly)
var FILEROOM_API_BASE = window.FILEROOM_API_BASE || '';
var CODEDESK_URL = window.CODEDESK_URL || '';

// ---------- Language / Translation (workspace dropdown) ----------
var baseLanguage = 'EN';
var activeLanguage = 'EN';
var translationsDb = {};
var langSelect = null;
var langDot = null;
var langRetransBtn = null;

// While true, autosave scheduling is suppressed (prevents blur-save from re-marking translations as "human").
var __ARTSTART_TRANSLATION_ACTION__ = false;

// Guards against stale async translation responses repainting the UI after a language switch.
// Keyed by "jobId::LANG" => requestId
var __ARTSTART_TRANSLATE_REQ__ = __ARTSTART_TRANSLATE_REQ__ || {};

// Centralized mousedown suppression helper.
// Clicking language UI must set this BEFORE focused fields blur (blur triggers autosave).
function _artstartSetTranslationAction_(on) {
  __ARTSTART_TRANSLATION_ACTION__ = (on === true);
}

// Attach a "translation action" mousedown handler to any element that can steal focus
// (native select, custom picker button, menu rows, retranslate button).
function _artstartBindTranslationActionMouseDown_(el) {
  if (!el || el.__artstartBoundTranslationMouseDown) return;
  try {
    el.addEventListener('mousedown', function () {
      _artstartSetTranslationAction_(true);
    });
    el.__artstartBoundTranslationMouseDown = true;
  } catch (e) {}
}

// One-page-load guard: prevents repeated auto-translate attempts on every refresh tick.
var __ARTSTART_AUTOTRANSLATE_DONE__ = {};

// Persist per-job language choice so async refreshes can't snap back to base.
var currentJobId = '';
var LANG_STORAGE_PREFIX = 'artstart_active_lang_v1:';

// Persist per-job, per-language "human vs machine" state so async refreshes can't spring back.
var LANG_STATE_PREFIX = 'artstart_lang_state_v1:'; // key: jobId:LANG -> "human" | "machine"

function _langStateKey_(jobId, lang) {
  return LANG_STATE_PREFIX + String(jobId || '') + ':' + String(lang || '').trim().toUpperCase();
}

function loadLangState_(jobId, lang) {
  try {
    if (!jobId || !lang || !window.localStorage) return '';
    return String(window.localStorage.getItem(_langStateKey_(jobId, lang)) || '').trim();
  } catch (e) {
    return '';
  }
}

function saveLangState_(jobId, lang, state) {
  try {
    if (!jobId || !lang || !state || !window.localStorage) return;
    window.localStorage.setItem(_langStateKey_(jobId, lang), String(state));
  } catch (e) {
    // ignore
  }
}

function loadActiveLanguage_(jobId) {
  try {
    if (!jobId || !window.localStorage) return '';
    return String(window.localStorage.getItem(LANG_STORAGE_PREFIX + jobId) || '').trim();
  } catch (e) {
    return '';
  }
}

function saveActiveLanguage_(jobId, lang) {
  try {
    if (!jobId || !lang || !window.localStorage) return;
    window.localStorage.setItem(LANG_STORAGE_PREFIX + jobId, String(lang));
  } catch (e) {
    // ignore
  }
}

// Persist per-job, per-language draft fields locally so fetchJob() can't overwrite unsaved edits.
var LANG_DRAFT_PREFIX = 'artstart_lang_draft_v1:'; // key: jobId:LANG -> JSON {at, fields}

function _langDraftKey_(jobId, lang) {
  return LANG_DRAFT_PREFIX + String(jobId || '') + ':' + String(lang || '').trim().toUpperCase();
}

function loadLangDraft_(jobId, lang) {
  try {
    if (!jobId || !lang || !window.localStorage) return null;
    var raw = window.localStorage.getItem(_langDraftKey_(jobId, lang));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function saveLangDraft_(jobId, lang, fields) {
  try {
    if (!jobId || !lang || !window.localStorage) return;
    var f = fields || {};
    var rec = {
      at: (new Date()).toISOString(),
      fields: {
        workingHeadline: String(f.workingHeadline || ''),
        workingSubhead: String(f.workingSubhead || ''),
        workingCta: String(f.workingCta || ''),
        workingBullets: String(f.workingBullets || ''),
        workingEditorHtml: String(f.workingEditorHtml || '')
      }
    };
    // For base language, also save metadata fields (website, email, notes, indents)
    // These are language-independent but need to persist to survive stale backend responses
    if (f.workingWebsite !== undefined) rec.fields.workingWebsite = String(f.workingWebsite || '');
    if (f.workingEmail !== undefined) rec.fields.workingEmail = String(f.workingEmail || '');
    if (f.workingNotes !== undefined) rec.fields.workingNotes = String(f.workingNotes || '');
    if (f.workingIndentH !== undefined) rec.fields.workingIndentH = String(f.workingIndentH || '');
    if (f.workingIndentV !== undefined) rec.fields.workingIndentV = String(f.workingIndentV || '');
    window.localStorage.setItem(_langDraftKey_(jobId, lang), JSON.stringify(rec));
  } catch (e) {
    // ignore
  }
}

var __LANG_OPTION_LABELS_CACHED__ = false;

function cacheLangOptionLabelsOnce_() {
  if (__LANG_OPTION_LABELS_CACHED__) return;
  if (!langSelect || !langSelect.options) return;

  try {
    Array.prototype.forEach.call(langSelect.options, function (opt) {
      if (!opt) return;

      // Store the base label once (strip any existing square prefix)
      var t = String(opt.textContent || '').replace(/^[\u25A0\u25A1]\s*/g, '');
      if (!opt.getAttribute('data-base-label')) {
        opt.setAttribute('data-base-label', t);
      }
    });

    __LANG_OPTION_LABELS_CACHED__ = true;
  } catch (e) {}
}

function isLangHumanEdited_(lang) {
  var jobIdNow = currentJobId || getJobIdFromQuery();
  lang = String(lang || '').trim().toUpperCase();
  if (!jobIdNow || !lang || lang === baseLanguage) return false;

  // 1) LocalStorage is authoritative (survives fetchJob() rebuilds and option repaints)
  var st = '';
  try { st = loadLangState_(jobIdNow, lang); } catch (_e) { st = ''; }
  if (st === 'human') return true;
  if (st === 'machine') return false;

  // 2) Fallback to in-memory db (best effort)
  var entry = translationsDb && translationsDb[lang];
  return !!(entry && entry.human === true);
}

function paintLangOptionSquares_() {
  // Native <select><option> rows cannot reliably render Ascend-colored squares.
  // We now render the real square regime inside a custom menu (see below).
  // This function is retained ONLY to scrub any legacy □/■ prefixes.
  if (!langSelect || !langSelect.options) return;

  try {
    Array.prototype.forEach.call(langSelect.options, function (opt) {
      if (!opt) return;

      var baseLabel = opt.getAttribute('data-base-label');
      if (!baseLabel) {
        baseLabel = String(opt.textContent || '').replace(/^[\u25A0\u25A1]\s*/g, '');
        opt.setAttribute('data-base-label', baseLabel);
      }

      opt.textContent = baseLabel;
    });
  } catch (e) {}
}

function updateLangDot_() {
  // Always scrub legacy □/■ prefixes if any linger
  cacheLangOptionLabelsOnce_();
  paintLangOptionSquares_();

  // Determine decoupled state for the ACTIVE language (localStorage is authoritative)
  var humanEdited = isLangHumanEdited_(activeLanguage);

  // Square regime:
  // - EN: hidden
  // - non-EN machine-linked: solid blue (default .artstart-language-square)
  // - non-EN human-edited: empty orange (add .is-empty)
  if (langDot) {
    if (!activeLanguage || activeLanguage === baseLanguage) {
      langDot.classList.add('is-hidden');
      langDot.classList.remove('is-empty');
    } else {
      langDot.classList.remove('is-hidden');
      langDot.classList.toggle('is-empty', !!humanEdited);
    }
  }

  // Red re-translate button appears ONLY when:
  // - non-EN active, AND
  // - human-edited/decoupled
  if (langRetransBtn) {
    var show = (activeLanguage !== baseLanguage) && !!humanEdited;
    langRetransBtn.classList.toggle('is-hidden', !show);
  }

  // Keep the custom picker button/menu squares in sync
  updateLangPickerUI_();
}

/* ============================================================
   LANGUAGE PICKER — BASELINE + CUSTOM MENU (COLORED SQUARES)
   Blue filled  = machine-linked
   Orange empty = human-edited / decoupled
   Red filled   = manual retranslate button (already exists)
   ============================================================ */

var __LANG_BASELINE_SIGS__ = {}; // lang -> signature
var __LANG_PICKER_BUILT__ = false;
var __LANG_PICKER_WRAP__ = null;
var __LANG_PICKER_BTN__ = null;
var __LANG_PICKER_BTN_LABEL__ = null;
var __LANG_PICKER_MENU__ = null;

function _readWorkingFields_() {
  // Get content from Tiptap editor if available
  if (typeof window.__ARTSTART_HTML_TO_FIELDS__ === 'function') {
    return window.__ARTSTART_HTML_TO_FIELDS__();
  }

  // Legacy fallback
  var f = {};
  var v;

  v = document.getElementById('working-headline'); if (v) f.workingHeadline = v.value || '';
  v = document.getElementById('working-subhead');  if (v) f.workingSubhead  = v.value || '';
  v = document.getElementById('working-cta');      if (v) f.workingCta      = v.value || '';
  v = document.getElementById('working-bullets');  if (v) f.workingBullets  = v.value || '';

  return f;
}

function _fieldsSig_(f) {
  var x = f || {};
  return JSON.stringify([
    String(x.workingHeadline || ''),
    String(x.workingSubhead || ''),
    String(x.workingCta || ''),
    String(x.workingBullets || ''),
    String(x.workingEditorHtml || ''),
    String(x.workingIndentH || ''),
    String(x.workingIndentV || '')
  ]);
}

function setLangBaseline_(lang, fields) {
  lang = String(lang || '').trim().toUpperCase();
  if (!lang || lang === baseLanguage) return;
  __LANG_BASELINE_SIGS__[lang] = _fieldsSig_(fields || {});
}

function langHasChangedFromBaseline_(lang, fields) {
  lang = String(lang || '').trim().toUpperCase();
  if (!lang || lang === baseLanguage) return false;

  var sigNow = _fieldsSig_(fields || {});
  var sigBase = __LANG_BASELINE_SIGS__[lang];

  // If we don't yet have a baseline, do NOT assume "human" (prevents false positives).
  if (!sigBase) return false;

  return sigNow !== sigBase;
}

function clearLangDraft_(jobId, lang) {
  try {
    if (!jobId || !lang || !window.localStorage) return;
    window.localStorage.removeItem(_langDraftKey_(jobId, lang));
  } catch (e) {}
}

// Persist per-job base-language translatable fields so non-EN→non-EN switches
// can still know whether EN has any text (prevents "blank entry short-circuit").
var BASE_TEXT_PREFIX = 'artstart_base_text_v1:'; // key: jobId -> JSON {at, fields}

function _baseTextKey_(jobId) {
  return BASE_TEXT_PREFIX + String(jobId || '');
}

function saveBaseText_(jobId, fields) {
  try {
    if (!jobId || !window.localStorage) return;
    var f = fields || {};
    var rec = {
      at: (new Date()).toISOString(),
      fields: {
        workingHeadline: String(f.workingHeadline || ''),
        workingSubhead:  String(f.workingSubhead  || ''),
        workingCta:      String(f.workingCta      || ''),
        workingBullets:  String(f.workingBullets  || '')
      }
    };
    window.localStorage.setItem(_baseTextKey_(jobId), JSON.stringify(rec));
  } catch (e) {
    // ignore
  }
}

function loadBaseText_(jobId) {
  try {
    if (!jobId || !window.localStorage) return null;
    var raw = window.localStorage.getItem(_baseTextKey_(jobId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function baseHasTextForJob_(jobId) {
  try {
    var rec = loadBaseText_(jobId);
    var f = (rec && rec.fields) ? rec.fields : {};
    return !!(
      String(f.workingHeadline || '').trim() ||
      String(f.workingSubhead  || '').trim() ||
      String(f.workingCta      || '').trim() ||
      String(f.workingBullets  || '').trim()
    );
  } catch (_eBH0) {
    return false;
  }
}

function getJobLocalLangs_(jobId) {
  if (!jobId || !window.localStorage) return [];
  var out = {};
  try {
    for (var i = 0; i < window.localStorage.length; i++) {
      var k = window.localStorage.key(i);
      if (!k) continue;

      if (k.indexOf(LANG_STATE_PREFIX + jobId + ':') === 0) {
        var lang = k.substring((LANG_STATE_PREFIX + jobId + ':').length);
        if (lang) out[String(lang).trim().toUpperCase()] = true;
      }

      if (k.indexOf(LANG_DRAFT_PREFIX + jobId + ':') === 0) {
        var lang2 = k.substring((LANG_DRAFT_PREFIX + jobId + ':').length);
        if (lang2) out[String(lang2).trim().toUpperCase()] = true;
      }
    }
  } catch (e) {
    return [];
  }
  return Object.keys(out);
}

function ensureLangPickerBuilt_() {
  if (__LANG_PICKER_BUILT__) return;
  if (!langSelect) return;

  try {
    // Hide the native select (we keep it for state + change events)
    langSelect.classList.add('is-hidden');

    __LANG_PICKER_WRAP__ = document.createElement('div');
    __LANG_PICKER_WRAP__.className = 'artstart-langpicker';

    __LANG_PICKER_BTN__ = document.createElement('button');
    __LANG_PICKER_BTN__.type = 'button';
    __LANG_PICKER_BTN__.className = 'artstart-langpicker-btn';
    __LANG_PICKER_BTN__.setAttribute('aria-haspopup', 'listbox');
    __LANG_PICKER_BTN__.setAttribute('aria-expanded', 'false');

    var sq = document.createElement('span');
    sq.className = 'artstart-language-square';
    sq.setAttribute('aria-hidden', 'true');

    __LANG_PICKER_BTN_LABEL__ = document.createElement('span');
    __LANG_PICKER_BTN_LABEL__.className = 'artstart-langpicker-label';

    __LANG_PICKER_BTN__.appendChild(sq);
    __LANG_PICKER_BTN__.appendChild(__LANG_PICKER_BTN_LABEL__);

    __LANG_PICKER_MENU__ = document.createElement('div');
    __LANG_PICKER_MENU__.className = 'artstart-langpicker-menu is-hidden';
    __LANG_PICKER_MENU__.setAttribute('role', 'listbox');

    // Insert wrapper where the select lives
    var parent = langSelect.parentNode;
    parent.insertBefore(__LANG_PICKER_WRAP__, langSelect);
    __LANG_PICKER_WRAP__.appendChild(__LANG_PICKER_BTN__);
    __LANG_PICKER_WRAP__.appendChild(__LANG_PICKER_MENU__);
    __LANG_PICKER_WRAP__.appendChild(langSelect);

    // Must be mousedown so it runs BEFORE the focused field blurs (blur triggers autosave).
    _artstartBindTranslationActionMouseDown_(__LANG_PICKER_BTN__);

    __LANG_PICKER_BTN__.addEventListener('click', function () {
      var open = !__LANG_PICKER_MENU__.classList.contains('is-hidden');
      if (open) {
        __LANG_PICKER_MENU__.classList.add('is-hidden');
        __LANG_PICKER_BTN__.setAttribute('aria-expanded', 'false');

        // If user just opened/closed the menu (no language change), do not leave suppression stuck on.
        _artstartSetTranslationAction_(false);
        return;
      }

      renderLangPickerMenu_();
      __LANG_PICKER_MENU__.classList.remove('is-hidden');
      __LANG_PICKER_BTN__.setAttribute('aria-expanded', 'true');
    });

    document.addEventListener('mousedown', function (ev) {
      if (!__LANG_PICKER_WRAP__) return;
      if (__LANG_PICKER_MENU__.classList.contains('is-hidden')) return;
      if (__LANG_PICKER_WRAP__.contains(ev.target)) return;
      __LANG_PICKER_MENU__.classList.add('is-hidden');
      __LANG_PICKER_BTN__.setAttribute('aria-expanded', 'false');

      // Closing without changing should not leave autosave suppression stuck.
      _artstartSetTranslationAction_(false);
    });

    __LANG_PICKER_BUILT__ = true;
  } catch (e) {}
}

function renderLangPickerMenu_() {
  if (!__LANG_PICKER_MENU__ || !langSelect || !langSelect.options) return;

  __LANG_PICKER_MENU__.innerHTML = '';

  try {
    Array.prototype.forEach.call(langSelect.options, function (opt) {
      if (!opt) return;

      var lang = String(opt.value || '').trim().toUpperCase();

      var baseLabel = opt.getAttribute('data-base-label');
      if (!baseLabel) {
        baseLabel = String(opt.textContent || '').replace(/^[\u25A0\u25A1]\s*/g, '');
        opt.setAttribute('data-base-label', baseLabel);
      }

      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'artstart-langpicker-item';
      row.setAttribute('role', 'option');
      row.setAttribute('data-lang', lang);

      if (lang === activeLanguage) {
        row.classList.add('is-active');
        row.setAttribute('aria-selected', 'true');
      } else {
        row.setAttribute('aria-selected', 'false');
      }

      // Square (non-EN only)
      if (lang && lang !== baseLanguage) {
        var sq = document.createElement('span');
        sq.className = 'artstart-language-square';
        if (isLangHumanEdited_(lang)) sq.classList.add('is-empty');
        sq.setAttribute('aria-hidden', 'true');
        row.appendChild(sq);
      } else {
        var spacer = document.createElement('span');
        spacer.className = 'artstart-langpicker-spacer';
        spacer.setAttribute('aria-hidden', 'true');
        row.appendChild(spacer);
      }

      var label = document.createElement('span');
      label.className = 'artstart-langpicker-item-label';
      label.textContent = baseLabel;

      row.appendChild(label);

      // Must be mousedown so it runs BEFORE the focused field blurs (blur triggers autosave).
      _artstartBindTranslationActionMouseDown_(row);

      row.addEventListener('click', function () {
        try {
          langSelect.value = lang;
          var ev = document.createEvent('HTMLEvents');
          ev.initEvent('change', true, true);
          langSelect.dispatchEvent(ev);
        } catch (e) {}

        __LANG_PICKER_MENU__.classList.add('is-hidden');
        __LANG_PICKER_BTN__.setAttribute('aria-expanded', 'false');
      });

      __LANG_PICKER_MENU__.appendChild(row);
    });
  } catch (e) {}
}

function updateLangPickerUI_() {
  if (!__LANG_PICKER_BUILT__ || !__LANG_PICKER_BTN__ || !langSelect) return;

  try {
    // Button label reflects active option label
    var opt = langSelect.options[langSelect.selectedIndex];
    var baseLabel = opt ? (opt.getAttribute('data-base-label') || String(opt.textContent || '').replace(/^[\u25A0\u25A1]\s*/g, '')) : '';
    if (__LANG_PICKER_BTN_LABEL__) __LANG_PICKER_BTN_LABEL__.textContent = baseLabel;

    // Button square reflects active language state (non-EN only)
    var sq = __LANG_PICKER_BTN__.querySelector('.artstart-language-square');
    if (sq) {
      if (!activeLanguage || activeLanguage === baseLanguage) {
        sq.style.opacity = '0';
      } else {
        sq.style.opacity = '1';
        sq.classList.toggle('is-empty', isLangHumanEdited_(activeLanguage));
      }
    }

    // If menu is open, re-render rows to update squares/active highlight
    if (__LANG_PICKER_MENU__ && !__LANG_PICKER_MENU__.classList.contains('is-hidden')) {
      renderLangPickerMenu_();
    }
  } catch (e) {}
}

function retranslateLanguage_(lang) {
  var jobIdNow = getJobIdFromQuery();
  if (!jobIdNow) return;

  lang = String(lang || '').trim().toUpperCase();
  if (!lang || lang === baseLanguage) return;

  setSaveStatus('Translating…');

  // Guard against stale async responses repainting the UI after a language switch.
  var requestedLang = lang;
  var __reqKey = String(jobIdNow) + '::' + String(requestedLang);
  var __reqId = String(Date.now()) + ':' + Math.random().toString(16).slice(2);
  __ARTSTART_TRANSLATE_REQ__ = __ARTSTART_TRANSLATE_REQ__ || {};
  __ARTSTART_TRANSLATE_REQ__[__reqKey] = __reqId;

  var translateUrl = ARTSTART_API_BASE +
    '?action=translateArtStartFields' +
    '&jobId=' + encodeURIComponent(jobIdNow) +
    '&targetLanguage=' + encodeURIComponent(lang) +
    '&force=1';

  console.log('[Translation] Requesting:', translateUrl);

  fetch(translateUrl)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      console.log('[Translation] Response:', JSON.stringify(data, null, 2));

      if (!data || !data.success || !data.fields) {
        console.error('[Translation] Invalid response - missing success or fields');
        setSaveStatus('Save error');
        return;
      }

      // Ignore stale async responses (user switched languages while request was in flight).
      if (!__ARTSTART_TRANSLATE_REQ__ || __ARTSTART_TRANSLATE_REQ__[__reqKey] !== __reqId) return;
      if (String(activeLanguage || '').trim().toUpperCase() !== String(requestedLang || '').trim().toUpperCase()) return;

      // Overwrite local entry as machine translation (linked)
      translationsDb = translationsDb || {};
      translationsDb[lang] = {
        human: false,
        at: (new Date()).toISOString(),
        fields: {
          workingHeadline: String((data.fields || {}).workingHeadline || ''),
          workingSubhead: String((data.fields || {}).workingSubhead || ''),
          workingCta: String((data.fields || {}).workingCta || ''),
          workingBullets: String((data.fields || {}).workingBullets || ''),
          workingEditorHtml: String((data.fields || {}).workingEditorHtml || ''),
          // Per-language indents (inherited from English on machine translate)
          workingIndentH: String((data.fields || {}).workingIndentH || ''),
          workingIndentV: String((data.fields || {}).workingIndentV || '')
        }
      };

      // Ensure we are showing this language now
      activeLanguage = lang;
      saveActiveLanguage_(jobIdNow, activeLanguage);

      // Persist relink state + clear any stale human draft
      try { saveLangState_(jobIdNow, lang, 'machine'); } catch (_e0) {}
      try { clearLangDraft_(jobIdNow, lang); } catch (_e1) {}

      applyTranslatedFields_(data.fields);

      // Baseline must use NORMALIZED HTML from the editor, not original server HTML.
      // Tiptap normalizes HTML (whitespace, attribute order) when parsing, so
      // original !== editor.getHTML(). Using original would make baseline check
      // always return "changed" and trigger unwanted human-edit marking.
      var normalizedFields = {
        workingHeadline: data.fields.workingHeadline || '',
        workingSubhead: data.fields.workingSubhead || '',
        workingCta: data.fields.workingCta || '',
        workingBullets: data.fields.workingBullets || '',
        workingEditorHtml: (typeof window.__ARTSTART_GET_EDITOR_HTML__ === 'function')
          ? window.__ARTSTART_GET_EDITOR_HTML__()
          : (data.fields.workingEditorHtml || ''),
        workingIndentH: data.fields.workingIndentH || '',
        workingIndentV: data.fields.workingIndentV || ''
      };
      try { setLangBaseline_(lang, normalizedFields); } catch (_e2) {}

      // Also update translationsDb with normalized HTML so in-memory cache matches
      translationsDb[lang].fields.workingEditorHtml = normalizedFields.workingEditorHtml;

      updateLangDot_();
      setSaveStatus('Saved');
      __ARTSTART_TRANSLATION_ACTION__ = false;
    })
    .catch(function () {
      setSaveStatus('Save error');
      __ARTSTART_TRANSLATION_ACTION__ = false;
    });
}

function applyTranslatedFields_(f) {
  console.log('[applyTranslatedFields_] Called with:', JSON.stringify(f, null, 2));

  if (!f) return;
  var v;

  // Update Tiptap editor if available
  if (typeof window.__ARTSTART_FIELDS_TO_HTML__ === 'function' && typeof window.__ARTSTART_SET_EDITOR_HTML__ === 'function') {
    var html = null;

    // PRIORITY 1: Use workingEditorHtml from backend if available (server-side translated HTML)
    if (f.workingEditorHtml && f.workingEditorHtml.length > 10) {
      console.log('[applyTranslatedFields_] Using backend workingEditorHtml');
      html = f.workingEditorHtml;
    }

    // PRIORITY 2: Try to reconstruct HTML from client-side template
    if (!html) {
      var jobIdNow = currentJobId || getJobIdFromQuery();
      var langNow = String(activeLanguage || '').trim().toUpperCase();

      console.log('[applyTranslatedFields_] jobId:', jobIdNow, 'lang:', langNow);

      if (jobIdNow && langNow && typeof window.__ARTSTART_APPLY_TRANSLATION__ === 'function') {
        try {
          var hasTemplate = typeof window.__ARTSTART_GET_TEMPLATE__ === 'function' &&
                            window.__ARTSTART_GET_TEMPLATE__(jobIdNow, langNow);

          console.log('[applyTranslatedFields_] hasTemplate:', !!hasTemplate);

          if (hasTemplate) {
            var translatedBullets = String(f.workingBullets || '');
            var segments = translatedBullets.split('\n').filter(function(s) { return s.length > 0; });

            console.log('[applyTranslatedFields_] segments:', segments);

            html = window.__ARTSTART_APPLY_TRANSLATION__(segments, jobIdNow, langNow);
            console.log('[applyTranslatedFields_] reconstructed HTML:', html);
          }
        } catch (_eRT) {
          console.warn('Template reconstruction failed:', _eRT);
          html = null;
        }
      }
    }

    // PRIORITY 3: Fallback to legacy conversion
    if (!html) {
      console.log('[applyTranslatedFields_] Using fallback conversion');
      html = window.__ARTSTART_FIELDS_TO_HTML__(f);
      console.log('[applyTranslatedFields_] fallback HTML:', html);
    }

    console.log('[applyTranslatedFields_] Setting editor HTML, length:', (html || '').length);
    window.__ARTSTART_SET_EDITOR_HTML__(html);
  } else {
    console.warn('[applyTranslatedFields_] Tiptap functions not available');
  }

  // Legacy field fallback (if elements exist)
  v = document.getElementById('working-headline'); if (v) v.value = f.workingHeadline || '';
  v = document.getElementById('working-subhead');  if (v) v.value = f.workingSubhead || '';
  v = document.getElementById('working-cta');      if (v) v.value = f.workingCta || '';
  v = document.getElementById('working-bullets');  if (v) v.value = f.workingBullets || '';

  // EN-only meta fields must never come from translation records.
  // Only write these if the caller explicitly provided them (e.g., base job load).
  v = document.getElementById('working-website');  if (v && typeof f.workingWebsite !== 'undefined') v.value = f.workingWebsite || '';
  v = document.getElementById('working-email');    if (v && typeof f.workingEmail !== 'undefined') v.value = f.workingEmail || '';

  v = document.getElementById('working-notes');    if (v && typeof f.workingNotes !== 'undefined') v.value = f.workingNotes || '';

  // Per-language indents (German is longer, may need different positioning)
  if (typeof f.workingIndentH !== 'undefined' && f.workingIndentH !== '') {
    var indentHEl = document.getElementById('toolbar-indent-h');
    if (indentHEl) {
      indentHEl.value = f.workingIndentH;
      indentHEl.dispatchEvent(new Event('input'));
    }
  }
  if (typeof f.workingIndentV !== 'undefined' && f.workingIndentV !== '') {
    var indentVEl = document.getElementById('toolbar-indent-v');
    if (indentVEl) {
      indentVEl.value = f.workingIndentV;
      indentVEl.dispatchEvent(new Event('input'));
    }
  }

  // Legacy canvas sync (now handled by Tiptap directly)
  if (typeof syncCanvasTextFromFields === 'function') {
    try { syncCanvasTextFromFields(); } catch (e) {}
  }
  if (typeof autoscaleCanvasBands === 'function') {
    try { autoscaleCanvasBands(); } catch (e) {}
  }
}

  function setError(message) {
    var errEl = document.getElementById('artstart-error');
    var gridEl = document.getElementById('artstart-grid');
    if (errEl) {
      errEl.style.display = '';
      errEl.textContent = message || 'Something went wrong.';
    }
    if (gridEl) {
      gridEl.style.display = 'none';
    }
  }

  function clearError() {
    var errEl = document.getElementById('artstart-error');
    if (errEl) {
      errEl.style.display = 'none';
      errEl.textContent = '';
    }
  }

  // ---------------- QR attachment (FileRoom) ----------------

  function getCurrentUserEmail_() {
    try {
      if (window.Ascend && typeof window.Ascend.getCurrentUser === 'function') {
        var u = window.Ascend.getCurrentUser();
        var em = u && (u.email || u.userEmail);
        if (em) return String(em).trim();
      }
    } catch (e) {}

    // Fallback: try Ascend session objects
    try {
      if (window.localStorage) {
        var raw = window.localStorage.getItem('ascend_session_v1');
        if (raw) {
          var obj = JSON.parse(raw);
          var em2 = obj && (obj.userEmail || obj.email);
          if (em2) return String(em2).trim();
        }
      }
    } catch (e2) {}

    return '';
  }

  function qs_(id) { return document.getElementById(id); }

  function getQrState_() {
    var idEl = qs_('qrDriveFileId');
    var urlEl = qs_('qrOpenUrl');
    var txtEl = qs_('qrPayloadText');
    return {
      driveFileId: idEl ? String(idEl.value || '').trim() : '',
      openUrl: urlEl ? String(urlEl.value || '').trim() : '',
      payloadText: txtEl ? String(txtEl.value || '').trim() : ''
    };
  }

  function setQrState_(next) {
    var idEl = qs_('qrDriveFileId');
    var urlEl = qs_('qrOpenUrl');
    var txtEl = qs_('qrPayloadText');

    if (idEl) idEl.value = (next && next.driveFileId) ? String(next.driveFileId) : '';
    if (urlEl) urlEl.value = (next && next.openUrl) ? String(next.openUrl) : '';
    if (txtEl) txtEl.value = (next && next.payloadText) ? String(next.payloadText) : '';

    renderQrStage_();
  }

  function renderQrStage_() {
    var stageEl = qs_('artstart-qr-stage');
    var placeBtn = qs_('artstart-qr-place');
    var linkEl = qs_('artstart-qr-link');
    var imgEl = qs_('artstart-qr-img');
    var payloadEl = qs_('artstart-qr-payload');
    var clearBtn = qs_('artstart-qr-clear');

    if (!placeBtn || !linkEl || !imgEl || !payloadEl || !clearBtn) return;

    var s = getQrState_();
    var has = !!(s && s.driveFileId);

    if (stageEl) stageEl.classList.toggle('has-qr', has);

    placeBtn.style.display = has ? 'none' : '';
    linkEl.style.display = has ? 'block' : 'none';
    clearBtn.style.display = has ? '' : 'none';

    if (has) {
      // Normalize: driveFileId may be a raw id OR a full Drive URL.
      var rawId = String(s.driveFileId || '').trim();
      var driveId = rawId;

      // URL forms:
      // 1) ...open?id=FILEID
      // 2) .../file/d/FILEID/...
      // 3) ...uc?id=FILEID
      try {
        if (rawId.indexOf('http') === 0 || rawId.indexOf('drive.google.com') !== -1) {
          var m1 = rawId.match(/[?&]id=([^&]+)/i);
          var m2 = rawId.match(/\/d\/([^\/\?\#]+)/i);
          if (m1 && m1[1]) driveId = m1[1];
          else if (m2 && m2[1]) driveId = m2[1];
        }
      } catch (e) {}

      var fid = encodeURIComponent(String(driveId || '').trim());
      var href = String(s.openUrl || '').trim();
      if (!href) href = 'https://drive.google.com/open?id=' + fid;

      linkEl.href = href;

      // Use Google's CDN URL format (better CORS support than drive.google.com/uc)
      imgEl.onerror = null;
      imgEl.src = 'https://lh3.googleusercontent.com/d/' + fid;
      imgEl.onerror = function () {
        try { this.onerror = null; } catch (e) {}
        // Fallback to thumbnail endpoint
        this.src = 'https://drive.google.com/thumbnail?id=' + fid + '&sz=w512';
      };

      var pt2 = String(s.payloadText || '').trim();
      if (pt2) {
        payloadEl.textContent = pt2;
        payloadEl.style.display = '';
      } else {
        // Payload must be DestinationUrl only. If empty, show nothing.
        payloadEl.textContent = '';
        payloadEl.style.display = 'none';
      }
    } else {
      linkEl.href = '#';
      imgEl.removeAttribute('src');
      payloadEl.textContent = '';
      payloadEl.style.display = 'none';
    }
  }

  function openQrModal_() {
    var modal = qs_('artstart-qr-modal');
    if (!modal) return;

    modal.style.display = '';
    modal.setAttribute('aria-hidden', 'false');

    requestFileRoomQrList_();
  }

  function closeQrModal_() {
    var modal = qs_('artstart-qr-modal');
    if (!modal) return;

    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
  }

  function isLikelyQrAsset_(item) {
    if (!item) return false;

    var originRaw =
      (item.Origin || item.origin || item.Source || item.source || item.App || item.app || item.Type || item.type || item.Kind || item.kind) || '';
    var origin = String(originRaw).trim().toLowerCase();

    // Hard rule: anything from CodeDesk is a QR.
    if (origin === 'codedesk') return true;

    if (origin.indexOf('qr') !== -1) return true;
    if (origin.indexOf('codedesk') !== -1) return true;
    if (origin.indexOf('code desk') !== -1) return true;

    // Also accept rows that expose a DestinationUrl (canonical payload)
    var p = item.DestinationUrl || item.destinationUrl || item.destination_url || '';
    if (String(p).trim()) return true;

    return false;
  }

  function renderQrList_(items) {
    var list = qs_('artstart-qr-list');
    if (!list) return;

    list.innerHTML = '';

    var rows = (items || []).slice();

    // Prefer likely QR items first, but do NOT hide everything if tagging/keys differ.
    rows.sort(function(a, b){
      var qa = isLikelyQrAsset_(a) ? 1 : 0;
      var qb = isLikelyQrAsset_(b) ? 1 : 0;
      return qb - qa;
    });

    if (!rows.length) {
      var empty = document.createElement('div');
      empty.className = 'artstart-modal-note';
      empty.textContent = 'No QR assets found in FlatFile for your account.';
      list.appendChild(empty);
      return;
    }

    rows.forEach(function (item) {
      var title =
        item.title || item.Title || item.name || item.Name || item.FileName || item.filename || item.AssetName || 'QR';

        var openUrl =
        item.DrivePngOpenUrl ||
        item.openUrl || item.OpenUrl || item.openURL ||
        item.qrOpenUrl || item.QrOpenUrl || item.qr_open_url || '';

      // FileRoom registry returns PNG fields explicitly (DrivePngFileId / DrivePngOpenUrl).
      // SourceId is NOT the PNG file id — it’s the registry source key.
      // IMPORTANT: do NOT fall back to generic Id/id here; that is commonly the registry row id.
      var driveFileId =
        item.DrivePngFileId || item.drivePngFileId || item.drive_png_file_id ||
        item.driveFileId || item.DriveFileId || item.drive_file_id ||
        item.FileId || item.fileId || '';

      // Payload must be DestinationUrl only (FileRoom registry is the source of truth).
      // If DestinationUrl is empty, payload must be empty (no reconstruction, no subtitle fallbacks).
      var payloadText =
        item.DestinationUrl ||
        item.destinationUrl ||
        item.destination_url ||
        '';

      // If it looks like the human label, treat it as empty so UI falls back to openUrl.
      try {
        var pt = String(payloadText || '').trim();
        if (/codedesk/i.test(pt) && /flattened/i.test(pt)) payloadText = '';
      } catch (e) {}

      // If we can’t render it, it’s not selectable.
      if (!driveFileId) return;

      // Ensure a clickable link even if the registry row doesn’t store OpenUrl for the PNG.
      if (!openUrl) openUrl = 'https://drive.google.com/open?id=' + encodeURIComponent(driveFileId);

      var row = document.createElement('div');
      row.className = 'artstart-qr-row';

      var thumb = document.createElement('div');
      thumb.className = 'artstart-qr-thumb';

            // FileRoom-style provenance lane: bar + monogram letter (siblings)
      var icon = document.createElement('div');
      icon.className = 'artstart-qr-icon';

      var iconLabel = document.createElement('div');
      iconLabel.className = 'artstart-qr-icon-label';
      iconLabel.textContent = 'Q';

      // Bar first (absolute), then the letter sits in the lane
      thumb.appendChild(icon);
      thumb.appendChild(iconLabel);

      var text = document.createElement('div');
      text.className = 'artstart-qr-text';

      var t = document.createElement('div');
      t.className = 'artstart-qr-row-title';
      t.textContent = String(title || 'QR');

      var sub = document.createElement('div');
      sub.className = 'artstart-qr-row-sub';
      sub.textContent = String(payloadText || '').trim() ? String(payloadText) : openUrl;

      text.appendChild(t);
      text.appendChild(sub);

      row.appendChild(thumb);
      row.appendChild(text);

      row.addEventListener('click', function () {
        // Persist selection per-job so populateJob async refresh can't overwrite it.
        try {
          var jobKey = getJobIdFromQuery();
          if (jobKey && window.localStorage) {
            window.localStorage.setItem('artstart_qr_override_v1:' + jobKey, JSON.stringify({
              driveFileId: driveFileId,
              openUrl: openUrl,
              payloadText: String(payloadText || '').trim()
            }));
          }
        } catch (e2) {}

        setQrState_({
          driveFileId: driveFileId,
          openUrl: openUrl,
          payloadText: String(payloadText || '').trim()
        });

        // Trigger autosave via blur listeners: touch a working field momentarily.
        try {
          var notes = qs_('working-notes');
          if (notes) {
            notes.focus();
            notes.blur();
          }
        } catch (e) {}

        closeQrModal_();
      });

      list.appendChild(row);
    });
  }

  function requestFileRoomQrList_() {
    if (!FILEROOM_API_BASE) {
      renderQrList_([]);
      console.warn('FILEROOM_API_BASE is missing. Expose window.FILEROOM_API_BASE in ../../assets/ascend.js.');
      return;
    }

    var email = getCurrentUserEmail_();
    if (!email) {
      renderQrList_([]);
      console.warn('No user email available for FileRoom list.');
      return;
    }

    var callbackName = 'artstartFileRoomQrCallback_' + String(Date.now());
    window[callbackName] = function (payload) {
      try {
        var jobs = [];

        // Accept multiple payload shapes (FileRoom has varied over time)
        if (payload) {
          if (Array.isArray(payload.jobs)) jobs = payload.jobs;
          else if (payload.data && Array.isArray(payload.data.jobs)) jobs = payload.data.jobs;
          else if (payload.data && Array.isArray(payload.data.rows)) jobs = payload.data.rows;
          else if (Array.isArray(payload.rows)) jobs = payload.rows;
          else if (Array.isArray(payload.items)) jobs = payload.items;
        }

        renderQrList_(jobs);
      } catch (e) {
        console.warn('ArtStart: error in FileRoom QR callback', e);
        renderQrList_([]);
      }

      try { delete window[callbackName]; } catch (e2) { window[callbackName] = undefined; }
    };

    var url = new URL(FILEROOM_API_BASE);
    url.searchParams.set('action', 'listJobsForUser');

    // FileRoom has historically accepted different param keys; set both.
    url.searchParams.set('user_email', email);
    url.searchParams.set('userEmail', email);

    url.searchParams.set('limit', '1500');
    url.searchParams.set('callback', callbackName);

    var script = document.createElement('script');
    script.src = url.toString();
    script.async = true;
    document.body.appendChild(script);
  }

  function openCodeDeskNewQr_() {
    if (!CODEDESK_URL) {
      console.warn('CODEDESK_URL is missing. Expose window.CODEDESK_URL in ../../assets/ascend.js.');
      return;
    }

    var jobIdNow = getJobIdFromQuery();
    var target = CODEDESK_URL;

    // Lightweight return hint (no coupling required)
    try {
      var u = new URL(target, window.location.href);
      u.searchParams.set('origin', 'artstart');
      if (jobIdNow) u.searchParams.set('jobid', jobIdNow);
      target = u.toString();
    } catch (e) {}

    window.open(target, '_blank', 'noopener');
  }

  function initQrUi_() {
    var placeBtn = qs_('artstart-qr-place');
    var clearBtn = qs_('artstart-qr-clear');
    var modal = qs_('artstart-qr-modal');
    var modalClose = qs_('artstart-qr-modal-close');
    var newBtn = qs_('artstart-qr-new-btn');

    if (placeBtn) {
      placeBtn.addEventListener('click', function () {
        openQrModal_();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        try {
          var jobKey = getJobIdFromQuery();
          if (jobKey && window.localStorage) {
            window.localStorage.removeItem('artstart_qr_override_v1:' + jobKey);
          }
        } catch (e2) {}

        setQrState_({ driveFileId: '', openUrl: '', payloadText: '' });

        try {
          var notes = qs_('working-notes');
          if (notes) {
            notes.focus();
            notes.blur();
          }
        } catch (e) {}
      });
    }

    if (newBtn) {
      newBtn.addEventListener('click', function () {
        openCodeDeskNewQr_();
      });
    }

    if (modalClose) {
      modalClose.addEventListener('click', function () { closeQrModal_(); });
    }

    if (modal) {
      modal.addEventListener('click', function (evt) {
        var t = evt && evt.target;
        if (t && t.getAttribute && t.getAttribute('data-modal-close') === '1') {
          closeQrModal_();
        }
      });
    }

    // Initial paint
    renderQrStage_();
  }

  function setUserLabel() {
    var labelEl = document.getElementById('artstart-user-label');
    if (!labelEl) return;

    var email = getCurrentUserEmail_();

    if (email) {
      labelEl.textContent = 'Logged in as ' + email;
      document.documentElement.setAttribute('data-ascend-state', 'authenticated');
    } else {
      labelEl.textContent = 'Not logged in';
      document.documentElement.setAttribute('data-ascend-state', 'unauthenticated');
    }
  }

  function buildFormatPretty(job) {
    var trim = '—';
    if (job.trimWidth && job.trimHeight) {
      // Use whatever unit is already in the data; don’t add extra quotes
      trim = job.trimWidth + ' × ' + job.trimHeight;
    }

    // Bleed as-is (e.g., "3mm"), falling back to em dash when missing
    var bleed = job.bleed || '—';

    return { trim: trim, bleed: bleed };
  }

  function extractCanvasDims(job) {
    // Use pixel dimensions if present (digital)
    var pixelWidth = parseFloat(job.PixelWidth || job.pixelWidth);
    var pixelHeight = parseFloat(job.PixelHeight || job.pixelHeight);

    if (isFinite(pixelWidth) && pixelWidth > 0 &&
        isFinite(pixelHeight) && pixelHeight > 0) {
      return {
        kind: 'digital',
        width: pixelWidth,
        height: pixelHeight
      };
    }

    // Otherwise assume print (trim size)
    var trimWidth = parseFloat(job.trimWidth);
    var trimHeight = parseFloat(job.trimHeight);

    if (isFinite(trimWidth) && trimWidth > 0 &&
        isFinite(trimHeight) && trimHeight > 0) {
      return {
        kind: 'print',
        width: trimWidth,
        height: trimHeight
      };
    }

    return null;
  }

function renderCanvasPreview(job, dimsOverride, mediaKindOverride) {
    console.log('renderCanvasPreview called:', { job: job, dimsOverride: dimsOverride, mediaKindOverride: mediaKindOverride });
    console.log('job.bleed =', job && job.bleed);

    var box = document.getElementById('format-canvas-box');
    var noInfoEl = document.getElementById('canvas-noinfo');
    if (!box) return;

    var inner = box.querySelector('.artstart-canvas-inner');
    var bleedEl = box.querySelector('.artstart-canvas-bleed');
    var safeEl = box.querySelector('.artstart-canvas-safe');

    var dims = dimsOverride || (job ? extractCanvasDims(job) : null);
    var hasDims = !!dims;

    var mediaKind = mediaKindOverride || (hasDims ? dims.kind : null);
    var hideBleed = (mediaKind === 'digital');

    box.setAttribute('data-has-dimensions', hasDims ? 'true' : 'false');
    box.setAttribute('data-media-kind', mediaKind || '');

    if (!hasDims) {
      if (inner) {
        inner.style.width = '';
        inner.style.height = '';
      }
      if (bleedEl) {
        bleedEl.style.display = hideBleed ? 'none' : '';
        bleedEl.style.top = '';
        bleedEl.style.right = '';
        bleedEl.style.bottom = '';
        bleedEl.style.left = '';
      }
      if (safeEl) {
        safeEl.style.top = '';
        safeEl.style.right = '';
        safeEl.style.bottom = '';
        safeEl.style.left = '';
      }
      if (noInfoEl) {
        noInfoEl.style.display = 'flex';
      }
      return;
    }

    var w = dims.width || 1;
    var h = dims.height || 1;

    var displayWidth;
    var displayHeight;

    // Container constraints
    var maxContainerWidth = (box.clientWidth || 720) - 36; // minus padding
    var maxContainerHeight = 600; // height cap for preview

    if (mediaKind === 'digital') {
      // DIGITAL: Always 1:1 pixel dimensions. Overflow if larger than container.
      displayWidth = w;
      displayHeight = h;

      if (inner) {
        inner.style.width = displayWidth + 'px';
        inner.style.height = displayHeight + 'px';
      }

      // Typography scale for digital: always 1:1
      if (safeEl) {
        safeEl.dataset.baseScale = '1';
        safeEl.style.setProperty('--artstart-scale', '1.000');
      }
    } else {
      // PRINT: Scale to fit container, maintaining aspect ratio, capped by height.
      var bleedAmount = 0;
      if (job) {
        var rawBleed = job.bleed;
        if (rawBleed !== undefined && rawBleed !== null && rawBleed !== '') {
          var parsed = parseFloat(rawBleed);
          if (isFinite(parsed) && parsed > 0) {
            bleedAmount = parsed;
          }
        }
      }

      // Total artboard = trim + bleed on all four sides
      var totalWidth = w + bleedAmount * 2;
      var totalHeight = h + bleedAmount * 2;

      if (!isFinite(totalWidth) || totalWidth <= 0) totalWidth = w;
      if (!isFinite(totalHeight) || totalHeight <= 0) totalHeight = h;

      // Scale to fit within container, respecting aspect ratio
      var aspectRatio = totalWidth / totalHeight;

      // Start by fitting to height cap
      displayHeight = Math.min(maxContainerHeight, maxContainerWidth / aspectRatio);
      displayWidth = displayHeight * aspectRatio;

      // If width exceeds container, scale down by width instead
      if (displayWidth > maxContainerWidth) {
        displayWidth = maxContainerWidth;
        displayHeight = displayWidth / aspectRatio;
      }

      displayWidth = Math.round(displayWidth);
      displayHeight = Math.round(displayHeight);

      if (inner) {
        inner.style.width = displayWidth + 'px';
        inner.style.height = displayHeight + 'px';
      }

      // Typography scale for print: based on display size vs original inches
      // Use a reference PPI for consistent text sizing
      if (safeEl) {
        var pxPerUnit = displayWidth / totalWidth;
        var BASE_PX_PER_INCH = 72;
        var baseScale = pxPerUnit / BASE_PX_PER_INCH;

        if (!isFinite(baseScale) || baseScale <= 0) {
          baseScale = 1;
        }

        baseScale = Math.max(0.10, baseScale);

        safeEl.dataset.baseScale = String(baseScale);
        safeEl.style.setProperty('--artstart-scale', baseScale.toFixed(3));
      }
    }

    // Bleed amount for positioning (digital has none)
    var bleedAmount = 0;
    if (mediaKind !== 'digital' && job) {
      var rawBleed = job.bleed;
      if (rawBleed !== undefined && rawBleed !== null && rawBleed !== '') {
        var parsed = parseFloat(rawBleed);
        if (isFinite(parsed) && parsed > 0) {
          bleedAmount = parsed;
        }
      }
    }
    var totalWidth = w + bleedAmount * 2;
    var totalHeight = h + bleedAmount * 2;

    // DEBUG: log bleed calculation
    console.log('Canvas bleed debug:', {
      rawBleed: job && job.bleed,
      bleedAmount: bleedAmount,
      trimW: w,
      trimH: h,
      totalWidth: totalWidth,
      totalHeight: totalHeight,
      displayWidth: displayWidth,
      displayHeight: displayHeight,
      bleedRatioX: bleedAmount / totalWidth,
      bleedRatioY: bleedAmount / totalHeight
    });

    // 3) Position trim (magenta stroke) and bleed (dashed teal) correctly.
    if (safeEl) {
      if (mediaKind === 'digital') {
        // DIGITAL: trim is the document border (no bleed zone).
        safeEl.style.inset = '0';

        if (bleedEl) {
          bleedEl.style.display = 'none';
          bleedEl.style.inset = '';
        }
      } else if (bleedAmount > 0) {
        // PRINT with bleed: position based on actual bleed value.
        var bleedX = (bleedAmount / totalWidth) * displayWidth;
        var bleedY = (bleedAmount / totalHeight) * displayHeight;

        // Use inset shorthand to override CSS default
        var insetVal = bleedY + 'px ' + bleedX + 'px';
        safeEl.style.inset = insetVal;

        if (bleedEl) {
          bleedEl.style.display = hideBleed ? 'none' : '';
          bleedEl.style.inset = insetVal;
        }
      } else {
        // PRINT with no bleed configured: trim is at the edge.
        safeEl.style.inset = '0';

        if (bleedEl) {
          bleedEl.style.display = 'none';
        }
      }
    }

    if (noInfoEl) {
      noInfoEl.style.display = 'none';
    }
  }

  // --- Canvas scrollable detection (for digital 1:1 overflow) ---
  function updateCanvasScrollable_() {
    var box = document.getElementById('format-canvas-box');
    if (!box) return;

    // Check if content overflows the container
    var isScrollable = box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight;
    box.classList.toggle('is-scrollable', isScrollable);
  }

  function initCanvasDragPan_() {
    var box = document.getElementById('format-canvas-box');
    if (!box) return;

    // Drag-to-pan for digital jobs that overflow
    var isDragging = false;
    var startX, startY, scrollLeft, scrollTop;

    box.addEventListener('mousedown', function (e) {
      if (!box.classList.contains('is-scrollable')) return;

      isDragging = true;
      box.style.cursor = 'grabbing';
      startX = e.pageX - box.offsetLeft;
      startY = e.pageY - box.offsetTop;
      scrollLeft = box.scrollLeft;
      scrollTop = box.scrollTop;
      e.preventDefault();
    });

    document.addEventListener('mouseup', function () {
      if (isDragging) {
        isDragging = false;
        box.style.cursor = '';
      }
    });

    document.addEventListener('mousemove', function (e) {
      if (!isDragging) return;
      var x = e.pageX - box.offsetLeft;
      var y = e.pageY - box.offsetTop;
      var walkX = x - startX;
      var walkY = y - startY;
      box.scrollLeft = scrollLeft - walkX;
      box.scrollTop = scrollTop - walkY;
    });
  }

  // --- Canvas line layout helpers ---
  // Split text by hard returns and render each line as a span so we can measure widths precisely.
  function setCanvasLines(el, text, maxLines) {
    if (!el) return;

    var raw = (text || '');
    var lines = raw.split('\n');

    if (maxLines && maxLines > 0) {
      lines = lines.slice(0, maxLines);
    }

    // Clear
    while (el.firstChild) el.removeChild(el.firstChild);

    for (var i = 0; i < lines.length; i++) {
      var span = document.createElement('span');
      span.className = 'artstart-line';
      // Preserve empty lines as visible height.
      span.textContent = lines[i] === '' ? '\u00A0' : lines[i];
      el.appendChild(span);
    }
  }

  function _getLineSpans(rowEl) {
    if (!rowEl) return [];
    var spans = rowEl.querySelectorAll('.artstart-line');
    return spans && spans.length ? Array.prototype.slice.call(spans) : [];
  }

  function _prepareSpansForMeasure(spans) {
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      // No transforms; true typographic fit uses font-size only.
      s.style.transform = '';
      s.style.display = 'block';
      // Measure intrinsic width (override CSS temporarily)
      s.style.width = 'max-content';
      s.style.whiteSpace = 'pre';
    }
  }

  function _measureMaxLineWidthPx(rowEl) {
    var spans = _getLineSpans(rowEl);
    if (!spans.length) return 0;
    _prepareSpansForMeasure(spans);

    var maxW = 0;
    for (var i = 0; i < spans.length; i++) {
      // scrollWidth tracks intrinsic width (no transforms)
      var w = spans[i].scrollWidth || 0;
      if (w > maxW) maxW = w;
    }
    // Important: remove inline measurement width so CSS can right-align meta lines.
    for (var k = 0; k < spans.length; k++) {
      spans[k].style.width = '';
    }
    return maxW;
  }

  function _countLines(rowEl) {
    var spans = _getLineSpans(rowEl);
    return spans.length ? spans.length : 0;
  }

  // Fit a single band (rowEl) into its parent cell by font-size (no wrapping, no scaleX).
  // Returns the chosen font-size in px.
  function _fitRowToCellByFontSize(rowEl, cellEl, lineHeightMult, minPx, maxPx) {
    if (!rowEl || !cellEl) return minPx;

    var W = cellEl.clientWidth || 0;
    var apparentH = cellEl.clientHeight || 0;

    if (!W || !apparentH) return minPx;

    var N = _countLines(rowEl);
    if (!N) {
      rowEl.style.fontSize = '';
      return minPx;
    }

    var lh = lineHeightMult || 1.2;

    // Height-constrained max size (one line = full band height / lh, multi-line shares it)
    var byH = apparentH / (N * lh);

    var size = Math.min(maxPx, Math.max(minPx, byH));

    // Apply candidate size, then check width; reduce proportionally if needed.
    rowEl.style.fontSize = size.toFixed(2) + 'px';

    var maxLineW = _measureMaxLineWidthPx(rowEl);
    if (maxLineW > 0 && maxLineW > W) {
      var shrink = W / maxLineW;
      size = size * shrink;
      size = Math.min(maxPx, Math.max(minPx, size));
      rowEl.style.fontSize = size.toFixed(2) + 'px';
    }

    // One more pass (fonts measure slightly non-linear across sizes).
    maxLineW = _measureMaxLineWidthPx(rowEl);
    if (maxLineW > 0 && maxLineW > W) {
      var shrink2 = W / maxLineW;
      size = size * shrink2;
      size = Math.min(maxPx, Math.max(minPx, size));
      rowEl.style.fontSize = size.toFixed(2) + 'px';
    }

    return size;
  }

  // Fit website + email together inside the meta band (shared 10% cell).
  function _fitMetaBlock(cellEl, websiteRowEl, emailRowEl, lineHeightMult, minPx, maxPx) {
    if (!cellEl) return;

    var W = cellEl.clientWidth || 0;
    var H = cellEl.clientHeight || 0;
    if (!W || !H) return;

    var spansW = _getLineSpans(websiteRowEl);
    var spansE = _getLineSpans(emailRowEl);

    var linesCount = 0;
    if (spansW.length) linesCount += spansW.length;
    if (spansE.length) linesCount += spansE.length;

    // If nothing, clear inline sizes and exit.
    if (!linesCount) {
      if (websiteRowEl) websiteRowEl.style.fontSize = '';
      if (emailRowEl) emailRowEl.style.fontSize = '';
      return;
    }

    var lh = lineHeightMult || 1.2;

    var byH = H / (linesCount * lh);
    var size = Math.min(maxPx, Math.max(minPx, byH));

    if (websiteRowEl) websiteRowEl.style.fontSize = size.toFixed(2) + 'px';
    if (emailRowEl) emailRowEl.style.fontSize = size.toFixed(2) + 'px';

    // Measure max line width across both rows and shrink if needed.
    var maxW = 0;
    if (websiteRowEl) maxW = Math.max(maxW, _measureMaxLineWidthPx(websiteRowEl));
    if (emailRowEl) maxW = Math.max(maxW, _measureMaxLineWidthPx(emailRowEl));

    if (maxW > 0 && maxW > W) {
      var shrink = W / maxW;
      size = size * shrink;
      size = Math.min(maxPx, Math.max(minPx, size));
      if (websiteRowEl) websiteRowEl.style.fontSize = size.toFixed(2) + 'px';
      if (emailRowEl) emailRowEl.style.fontSize = size.toFixed(2) + 'px';
    }

    // One more pass.
    maxW = 0;
    if (websiteRowEl) maxW = Math.max(maxW, _measureMaxLineWidthPx(websiteRowEl));
    if (emailRowEl) maxW = Math.max(maxW, _measureMaxLineWidthPx(emailRowEl));

    if (maxW > 0 && maxW > W) {
      var shrink2 = W / maxW;
      size = size * shrink2;
      size = Math.min(maxPx, Math.max(minPx, size));
      if (websiteRowEl) websiteRowEl.style.fontSize = size.toFixed(2) + 'px';
      if (emailRowEl) emailRowEl.style.fontSize = size.toFixed(2) + 'px';
    }
  }

function autoscaleCanvasBands() {
  // Skip if using new Tiptap editor
  if (window.__ARTSTART_EDITOR__) return;

  var safe = document.querySelector('.artstart-canvas-safe');
  if (!safe) return;

  var cells = safe.querySelectorAll('.artstart-canvas-cell, .artstart-canvas-cell-meta');
  if (!cells || cells.length < 5) return;

  var headlineCell = cells[0];
  var subheadCell = cells[1];
  var ctaCell = cells[2];
  var bodyCell = cells[3];
  var metaCell = cells[4];

  var headlineEl = document.getElementById('canvas-headline');
  var subheadEl = document.getElementById('canvas-subhead');
  var ctaEl = document.getElementById('canvas-cta');
  var bodyEl = document.getElementById('canvas-body');
  var websiteEl = document.getElementById('canvas-website');
  var emailEl = document.getElementById('canvas-email');

  // Detect headline-only state
  var hasHeadline = headlineEl && headlineEl.textContent.trim();
  var hasOtherText =
    (subheadEl && subheadEl.textContent.trim()) ||
    (ctaEl && ctaEl.textContent.trim()) ||
    (bodyEl && bodyEl.textContent.trim()) ||
    (websiteEl && websiteEl.textContent.trim()) ||
    (emailEl && emailEl.textContent.trim());

  // Horizontal + digital hero behavior:
  // allow headline to consume full vertical space
  var box = document.getElementById('format-canvas-box');
  var isDigital = box && box.getAttribute('data-media-kind') === 'digital';
  var isHorizontal = safe.offsetWidth > safe.offsetHeight * 1.2;

  if (hasHeadline && !hasOtherText && isDigital && isHorizontal) {
    _fitRowToCellByFontSize(headlineEl, safe, 1.1, 6, 999);
    return;
  }

  // Default behavior (unchanged)
  _fitRowToCellByFontSize(headlineEl, headlineCell, 1.2, 6, 999);
  _fitRowToCellByFontSize(subheadEl, subheadCell, 1.2, 6, 999);
  _fitRowToCellByFontSize(ctaEl, ctaCell, 1.2, 6, 999);
  _fitRowToCellByFontSize(bodyEl, bodyCell, 1.3, 6, 999);
  _fitMetaBlock(metaCell, websiteEl, emailEl, 1.2, 6, 999);
}

  function syncCanvasTextFromFields() {
    // Skip if using new Tiptap editor
    if (window.__ARTSTART_EDITOR__) return;

    var box = document.getElementById('format-canvas-box');
    if (!box || box.getAttribute('data-has-dimensions') !== 'true') return;

    function val(id) {
      var el = document.getElementById(id);
      return el ? el.value : '';
    }

    var headline = val('working-headline').trim();
    var subhead = val('working-subhead').trim();
    var cta = val('working-cta').trim();

    var body = val('working-bullets');
    if (body) {
      // Keep internal line breaks; no soft wrapping, only hard returns.
      body = body.trim();
    }

    var website = val('working-website').trim();
    var email = val('working-email').trim();

    var headlineEl = document.getElementById('canvas-headline');
    var subheadEl = document.getElementById('canvas-subhead');
    var ctaEl = document.getElementById('canvas-cta');
    var bodyEl = document.getElementById('canvas-body');
    var websiteEl = document.getElementById('canvas-website');
    var emailEl = document.getElementById('canvas-email');

    // Render as explicit line spans so we can scaleX each line to "justify" horizontally.
    setCanvasLines(headlineEl, headline, 1);
    setCanvasLines(subheadEl, subhead, 2);
    setCanvasLines(ctaEl, cta, 4);
    setCanvasLines(bodyEl, body, 0); // 0 = unlimited
    setCanvasLines(websiteEl, website, 1);
    setCanvasLines(emailEl, email, 1);

    // After mirroring text into the canvas, fit each band by true font-size autoscale.
    autoscaleCanvasBands();
  }

  function autoscaleCanvas() {
    // Back-compat shim in case anything still calls autoscaleCanvas().
    autoscaleCanvasBands();
  }
  function populateJob(job) {
    // Store for view toggle re-render
    window.__ARTSTART_CURRENT_JOB__ = job;

    var gridEl = document.getElementById('artstart-grid');
    if (gridEl) {
      gridEl.style.display = '';
    }

    // QR attachment (base job metadata, not translated)
    try {
      // Prefer a user-picked QR override (prevents async refresh from snapping back to stale sheet fields)
      var jobKeyQr = (job && (job.jobId || job.ascendJobId)) || getJobIdFromQuery();
      var qrOverride = null;

      try {
        if (jobKeyQr && window.localStorage) {
          var rawQr = window.localStorage.getItem('artstart_qr_override_v1:' + jobKeyQr);
          if (rawQr) qrOverride = JSON.parse(rawQr);
        }
      } catch (_e) { qrOverride = null; }

      if (qrOverride && qrOverride.driveFileId) {
        // Sanitize stale overrides (older builds stored a human label or empty payload).
        try {
          var opt = String((qrOverride && qrOverride.payloadText) || '').trim();
          if (/codedesk/i.test(opt) && /flattened/i.test(opt)) opt = '';
          qrOverride.payloadText = opt;
        } catch (_e) {}

        // If override payload is empty, fall back to the job's canonical DestinationUrl fields only.
        if (!String((qrOverride && qrOverride.payloadText) || '').trim()) {
          qrOverride.payloadText = (job && (
            job.DestinationUrl || job.destinationUrl || job.destination_url
          )) || '';
        }

        setQrState_(qrOverride);
      } else {
        setQrState_({
          driveFileId: (job && (
            job.qrDrivePngFileId || job.QrDrivePngFileId || job.qr_drive_png_file_id ||
            job.qrDriveFileId || job.QrDriveFileId || job.qr_drive_file_id
          )) || '',
          openUrl: (job && (
            job.qrDrivePngOpenUrl || job.QrDrivePngOpenUrl || job.qr_drive_png_open_url ||
            job.qrOpenUrl || job.QrOpenUrl || job.qr_open_url
          )) || '',
          payloadText: (job && (
            job.DestinationUrl || job.destinationUrl || job.destination_url
          )) || ''
        });
      }
    } catch (e) {}

    // Header middle
    var headerTitleEl = document.getElementById('job-title');
    var headerMetaEl = document.getElementById('job-meta');
    var titleParts = [];
    if (job.jobTitle) titleParts.push(job.jobTitle);
    headerTitleEl.textContent = titleParts.join(' • ') || job.jobId || 'Job';

    var metaBits = [];
    if (job.publication) metaBits.push(job.publication);
    if (job.placement) metaBits.push(job.placement);
    headerMetaEl.textContent = metaBits.join(' • ');

    // Overview card
    var overviewTitleEl = document.getElementById('job-overview-title');
    if (overviewTitleEl) {
      // Filename: user-entered Job ID from intake (NordsonJobId),
      // fall back to internal Ascend id and other labels.
      overviewTitleEl.textContent =
        job.jobFilename ||      // from getArtStartJob_ (p.NordsonJobId)
        job.nordsonJobCode ||   // NordsonJobId fallback
        job.jobTitle ||         // extra fallback
        job.jobId ||            // internal Ascend id
        job.ascendJobId ||
        '—';
    }

    // Requested by
    var requesterName =
      job.requesterName ||
      job.requestedByName ||
      job.requestedByNameFirst ||
      '';
    var requesterEmail =
      job.requesterEmail ||
      job.requestedByEmail ||
      job.requestedByEmailAddress ||
      '';

    var requesterBits = [];
    if (requesterName) requesterBits.push(requesterName);
    if (requesterEmail) requesterBits.push('<' + requesterEmail + '>');

    var requesterEl = document.getElementById('job-overview-requester');
    if (requesterEl) {
      // Show just the email handle for the pill
      var requesterHandle = requesterEmail ? getEmailHandle_(requesterEmail) : (requesterName || '—');
      requesterEl.textContent = requesterHandle;
    }

    // Render collaborator chips
    renderCollaboratorChips_(job);

    // Dates
    var created =
      job.createdDatePretty ||
      job.createdDate ||
      job.createdOn ||
      '';
    var run =
      job.runDatePretty ||
      job.runDate ||
      job.goLiveDatePretty ||
      job.goLiveDate ||
      '';
    var materials =
      job.materialsDeadlinePretty ||
      job.materialsDeadline ||
      job.materialsDueDatePretty ||
      job.materialsDueDate ||
      job.materialsDue ||
      '';

    var createdEl = document.getElementById('job-overview-created');
    if (createdEl) createdEl.textContent = created || '—';

    var runEl = document.getElementById('job-overview-run');
    if (runEl) runEl.textContent = run || '—';

    var deadlineEl = document.getElementById('job-overview-deadline');
    if (deadlineEl) deadlineEl.textContent = materials || '—';

    // Notes field: seed from intake notes if workingNotes is empty, otherwise use workingNotes
    var notesEl = document.getElementById('working-notes');
    if (notesEl) {
      var notesValue = job.workingNotes || job.notes || job.intakeNotes || '';
      notesEl.value = notesValue;
    }

    // Format card
    var formatPretty = buildFormatPretty(job);
    var dimsForSize = extractCanvasDims(job);

    // Media kind:
    // 1) Trust MediaType from the sheet first
    // 2) Fall back to whatever extractCanvasDims decided
    var mediaKind = null;
    var rawMediaType = job && (job.mediaType || job.MediaType || job.media_type || '');
    if (rawMediaType) {
      var mt = String(rawMediaType).toLowerCase();
      if (mt.indexOf('digital') !== -1) {
        mediaKind = 'digital';
      } else if (mt.indexOf('print') !== -1) {
        mediaKind = 'print';
      }
    }
    if (!mediaKind && dimsForSize && dimsForSize.kind) {
      mediaKind = dimsForSize.kind;
    }

    var publicationEl = document.getElementById('format-publication');
    if (publicationEl) publicationEl.textContent = job.publication || '—';

    var placementEl = document.getElementById('format-placement');
    if (placementEl) placementEl.textContent = job.placement || '—';

    var sizeText = '—';
    if (dimsForSize && dimsForSize.kind === 'digital' &&
        isFinite(dimsForSize.width) && isFinite(dimsForSize.height)) {
      sizeText = Math.round(dimsForSize.width) + 'px × ' + Math.round(dimsForSize.height) + 'px';
    } else if (formatPretty.trim) {
      sizeText = formatPretty.trim;
    }

    var sizeEl = document.getElementById('format-size');
    if (sizeEl) sizeEl.textContent = sizeText;

    var bleedRowEl = document.getElementById('format-bleed-row');
    var bleedEl = document.getElementById('format-bleed');
    if (bleedEl) bleedEl.textContent = formatPretty.bleed;
    if (bleedRowEl) {
      // Hide bleed row entirely for digital pieces.
      bleedRowEl.style.display = mediaKind === 'digital' ? 'none' : '';
    }
    
    // Canvas preview (digital vs print, with bleed)
    renderCanvasPreview(job, dimsForSize, mediaKind);
    setTimeout(updateCanvasScrollable_, 0);

    // Set default indents based on safe zone size (replaces old CSS percentage padding)
    // Print: 6%, Digital: 2%
    // ONLY set defaults if no saved values exist - otherwise we overwrite user's saved indents
    var savedIndentH = job && job.workingIndentH;
    var savedIndentV = job && job.workingIndentV;
    if (!savedIndentH && !savedIndentV) {
      setTimeout(function() {
        var safeEl = document.querySelector('.artstart-canvas-safe');
        var indentH = document.getElementById('toolbar-indent-h');
        var indentV = document.getElementById('toolbar-indent-v');
        if (safeEl && indentH && indentV) {
          var pct = mediaKind === 'digital' ? 0.02 : 0.06;
          var defaultH = Math.round(safeEl.clientWidth * pct);
          var defaultV = Math.round(safeEl.clientHeight * pct);
          indentH.value = defaultH;
          indentV.value = defaultV;
          // Update visual only - don't trigger autosave for initial defaults
          if (typeof window.updateIndents === 'function') {
            window.updateIndents();
          }
        }
      }, 0);
    }

    // Working draft fields
    var prevActiveLanguage = activeLanguage;
    baseLanguage = (job && job.languagePrimary)
      ? String(job.languagePrimary).trim().toUpperCase()
      : 'EN';

    console.log('[populateJob] prevActiveLanguage:', prevActiveLanguage, 'baseLanguage:', baseLanguage);

    // Preserve user selection across fetchJob() refreshes.
    // Only snap to base if we have no prior selection.
    activeLanguage = prevActiveLanguage
      ? String(prevActiveLanguage).trim().toUpperCase()
      : baseLanguage;

    console.log('[populateJob] activeLanguage after preserve:', activeLanguage);

    // Parse translations JSON
    try {
      translationsDb = job && job.workingTranslationsJson ? JSON.parse(job.workingTranslationsJson) : {};
    } catch (e) {
      translationsDb = {};
    }

    // Enforce translation invariants locally: translationsDb[lang].fields contains ONLY translatable fields.
    try {
      translationsDb = translationsDb || {};
      Object.keys(translationsDb).forEach(function (lang) {
        var rec = translationsDb[lang];
        if (!rec || !rec.fields) return;
        var f = rec.fields || {};
        rec.fields = {
          workingHeadline: String(f.workingHeadline || ''),
          workingSubhead: String(f.workingSubhead || ''),
          workingCta: String(f.workingCta || ''),
          workingBullets: String(f.workingBullets || ''),
          workingEditorHtml: String(f.workingEditorHtml || '')
        };
      });
    } catch (_e) {}

    // Re-apply persisted "human vs machine" states so refreshes can't spring back.
    // IMPORTANT: "human" is only trusted if there is a local draft backing it.
    // This prevents stale state from making squares orange / showing the red button.
    try {
      var jobKeyState = (job && (job.jobId || job.ascendJobId)) || getJobIdFromQuery();
      translationsDb = translationsDb || {};

      // Ensure locally-known languages exist in translationsDb so they can be merged + displayed.
      var localLangs = getJobLocalLangs_(jobKeyState) || [];
      localLangs.forEach(function (L) {
        var langU = String(L || '').trim().toUpperCase();
        if (!langU || langU === baseLanguage) return;
        translationsDb[langU] = translationsDb[langU] || { human: false, fields: { workingHeadline:'', workingSubhead:'', workingCta:'', workingBullets:'', workingEditorHtml:'' } };
      });

  Object.keys(translationsDb).forEach(function (lang) {
    var langU2 = String(lang || '').trim().toUpperCase();
    if (!langU2 || langU2 === baseLanguage) return;

    var rec = translationsDb[lang] || {};
    var st = loadLangState_(jobKeyState, langU2);

    if (st === 'human') {
      var d = loadLangDraft_(jobKeyState, langU2);

      // ONLY accept human if draft exists.
      if (d && d.fields) {
        rec.human = true;
      } else {
        rec.human = false;
        try { saveLangState_(jobKeyState, langU2, 'machine'); } catch (_eS) {}
      }

      translationsDb[lang] = rec;
      return;
    }

    if (st === 'machine') {
      rec.human = false;
      translationsDb[lang] = rec;
      return;
    }

    // No persisted state: default is machine-linked
    rec.human = false;
    translationsDb[lang] = rec;
  });
} catch (_e2) {}

    // Restore saved language selection for this job (prevents snap-back during async refreshes)
    var jobKey = (job && (job.jobId || job.ascendJobId)) || getJobIdFromQuery();
    var savedLang = loadActiveLanguage_(jobKey);
    console.log('[populateJob] savedLang from localStorage:', savedLang);
    if (savedLang) {
      activeLanguage = savedLang;
      console.log('[populateJob] activeLanguage set to savedLang:', activeLanguage);
    }

    // Merge local drafts last so fetchJob() can never overwrite unsaved/just-saved translation edits.
    // Include locally-known languages so edits persist even if the server payload lags.
    try {
      var jobKeyDraft = jobKey;
      var langsToMerge = {};

      langsToMerge[String(activeLanguage || '').trim().toUpperCase()] = true;
      Object.keys(translationsDb || {}).forEach(function (l) { langsToMerge[String(l || '').trim().toUpperCase()] = true; });
      (getJobLocalLangs_(jobKeyDraft) || []).forEach(function (l2) { langsToMerge[String(l2 || '').trim().toUpperCase()] = true; });

      Object.keys(langsToMerge).forEach(function (lang) {
        if (!lang || lang === baseLanguage) return;

        var d = loadLangDraft_(jobKeyDraft, lang);
        if (!d || !d.fields) return;

        // Draft exists => this language is human-edited/decoupled
        try { saveLangState_(jobKeyDraft, lang, 'human'); } catch (_eS) {}

        translationsDb = translationsDb || {};
        translationsDb[lang] = translationsDb[lang] || {};
        translationsDb[lang].human = true;
        translationsDb[lang].edited = true;
        translationsDb[lang].at = d.at || (new Date()).toISOString();
        translationsDb[lang].fields = {
          workingHeadline: String(d.fields.workingHeadline || ''),
          workingSubhead:  String(d.fields.workingSubhead || ''),
          workingCta:      String(d.fields.workingCta || ''),
          workingBullets:  String(d.fields.workingBullets || ''),
          workingEditorHtml: String(d.fields.workingEditorHtml || '')
        };
      });
    } catch (_e4) {}

    // NOTE: Baselines are now set AFTER content is applied to the editor,
    // using normalized HTML from Tiptap. This prevents false "changed" detection
    // due to HTML normalization differences. See baseline setting in paths (1), (2), (3) below.

    // Populate language dropdown
    if (langSelect) {
      langSelect.innerHTML = '';
      // Base language first (muted label)
      var optBase = document.createElement('option');
      optBase.value = baseLanguage;

      // Base language should read as a human label immediately (prevents "EN (EN)" flash/stick)
      optBase.textContent = 'English' + ' (' + baseLanguage + ')';
      try { optBase.setAttribute('data-base-label', optBase.textContent); } catch (_eBLabel) {}

      langSelect.appendChild(optBase);

      // Ensure the current selection exists immediately so the UI never snaps to base.
      if (activeLanguage && activeLanguage !== baseLanguage) {
        var optKeep = document.createElement('option');
        optKeep.value = activeLanguage;
        optKeep.textContent = activeLanguage + ' (' + activeLanguage + ')';
        langSelect.appendChild(optKeep);
      }

      // Keep current language selected (even before listLanguages returns).
      langSelect.value = activeLanguage;

      // Pull supported languages from backend
      try {
        var url = ARTSTART_API_BASE + '?action=listLanguages';
        fetch(url)
          .then(function (r) { return r.json(); })
          .then(function (payload) {
            var langs = (payload && payload.languages) ? payload.languages : [];
            langs.forEach(function (l) {
              var code = String((l && l.code) || '').trim().toUpperCase();
              var label = String((l && l.label) || code).trim();
              if (!code) return;

// If this is the base language, update the existing base option label to "Language (CODE)".
if (code === baseLanguage) {
  try {
    var baseOpt = langSelect && langSelect.querySelector && langSelect.querySelector('option[value="' + code + '"]');
    if (baseOpt) {
      baseOpt.textContent = label + ' (' + code + ')';
      try { baseOpt.setAttribute('data-base-label', baseOpt.textContent); } catch (_eB0lbl) {}
    }
  } catch (_eB0) {}
  return;
}

              // Avoid duplicates (we may have inserted a temporary option to preserve selection)
              // BUT: if it exists already, upgrade its label so we don't get stuck with "FR (FR)" forever.
              try {
                var existingOpt = langSelect && langSelect.querySelector && langSelect.querySelector('option[value="' + code + '"]');
                if (existingOpt) {
                  existingOpt.textContent = label + ' (' + code + ')';
                  try { existingOpt.setAttribute('data-base-label', label + ' (' + code + ')'); } catch (_eLbl) {}
                  return;
                }
              } catch (e) {}

              var opt = document.createElement('option');
              opt.value = code;
              opt.textContent = label + ' (' + code + ')';
              langSelect.appendChild(opt);
            });

            // listLanguages arrives async; re-assert current selection.
            langSelect.value = activeLanguage;
            updateLangDot_();
          })
          .catch(function () {
            // If listLanguages fails, leave base only.
            langSelect.value = activeLanguage;
            updateLangDot_();
          });
      } catch (e) {
            if (langSelect) langSelect.value = activeLanguage;
            updateLangDot_();
      }
     }   
  
    updateLangDot_();

    // Prevent "English snapback":
    // If a non-base language is active, NEVER overwrite the 4 translation fields with EN.
    // Prefer: (1) cached translationsDb, (2) local lang draft v1, (3) backend translated-fields fetch.
    var usedTranslation = false;
    console.log('[populateJob] Final check - activeLanguage:', activeLanguage, 'baseLanguage:', baseLanguage);
    if (activeLanguage && baseLanguage && activeLanguage !== baseLanguage) {
      console.log('[populateJob] Loading translation content for:', activeLanguage);
      var keyUpper = String(activeLanguage).trim().toUpperCase();
      var keyLower = keyUpper.toLowerCase();
      var entry = translationsDb && (translationsDb[keyUpper] || translationsDb[keyLower]);

      // (1) In-memory cache
      if (entry && entry.fields) {
        // Mark that populateJob is handling content, so populateEditorFromJob won't overwrite with English
        window.__ARTSTART_POPULATE_JOB_RAN__ = true;
        applyTranslatedFields_(entry.fields);
        // Update baseline with NORMALIZED HTML from editor (prevents false "changed" detection)
        var normalizedEntry = {
          workingHeadline: entry.fields.workingHeadline || '',
          workingSubhead: entry.fields.workingSubhead || '',
          workingCta: entry.fields.workingCta || '',
          workingBullets: entry.fields.workingBullets || '',
          workingEditorHtml: (typeof window.__ARTSTART_GET_EDITOR_HTML__ === 'function')
            ? window.__ARTSTART_GET_EDITOR_HTML__()
            : (entry.fields.workingEditorHtml || ''),
          workingIndentH: entry.fields.workingIndentH || '',
          workingIndentV: entry.fields.workingIndentV || ''
        };
        try { setLangBaseline_(keyUpper, normalizedEntry); } catch (_eBL) {}
        // Update in-memory cache with normalized HTML
        entry.fields.workingEditorHtml = normalizedEntry.workingEditorHtml;
        usedTranslation = true;
        updateLangDot_();
      }

      // (2) Local per-language draft (authoritative for human edits)
      if (!usedTranslation) {
        try {
          var jobIdNow = currentJobId || (job && job.id) || getJobIdFromQuery();
          var localDraft = loadLangDraft_(jobIdNow, keyUpper);
          if (localDraft && localDraft.fields) {
            // Mark that populateJob is handling content, so populateEditorFromJob won't overwrite with English
            window.__ARTSTART_POPULATE_JOB_RAN__ = true;
            applyTranslatedFields_(localDraft.fields);
            // Baseline must use normalized HTML from editor
            var normalizedDraft = {
              workingHeadline: localDraft.fields.workingHeadline || '',
              workingSubhead: localDraft.fields.workingSubhead || '',
              workingCta: localDraft.fields.workingCta || '',
              workingBullets: localDraft.fields.workingBullets || '',
              workingEditorHtml: (typeof window.__ARTSTART_GET_EDITOR_HTML__ === 'function')
                ? window.__ARTSTART_GET_EDITOR_HTML__()
                : (localDraft.fields.workingEditorHtml || ''),
              workingIndentH: localDraft.fields.workingIndentH || '',
              workingIndentV: localDraft.fields.workingIndentV || ''
            };
            try { setLangBaseline_(keyUpper, normalizedDraft); } catch (_eBL0) {}
            try { saveLangState_(jobIdNow, keyUpper, 'human'); } catch (_eST0) {}
            translationsDb = translationsDb || {};
            translationsDb[keyUpper] = translationsDb[keyUpper] || {};
            translationsDb[keyUpper].human = true;
            translationsDb[keyUpper].edited = true;
            translationsDb[keyUpper].fields = normalizedDraft;
            usedTranslation = true;
            updateLangDot_();
          }
        } catch (_eLD0) {}
      }

      // (3) Backend fetch for this language if we still have nothing (prevents "empty unless truly missing")
      if (!usedTranslation) {
        try {
          var jobIdNow2 = currentJobId || (job && job.id) || getJobIdFromQuery();
          if (jobIdNow2) {
            // Mark that populateJob is handling content (async, but prevents race with populateEditorFromJob)
            window.__ARTSTART_POPULATE_JOB_RAN__ = true;

            var urlT = ARTSTART_API_BASE
              + '?action=translateArtStartFields'
              + '&jobId=' + encodeURIComponent(String(jobIdNow2))
              + '&targetLanguage=' + encodeURIComponent(String(keyUpper));

            fetch(urlT)
              .then(function (r) { return r.json(); })
              .then(function (payload) {
                var f = payload && payload.fields ? payload.fields : null;
                if (!f) return;

                var fields = {
                  workingHeadline: String(f.workingHeadline || ''),
                  workingSubhead:  String(f.workingSubhead || ''),
                  workingCta:      String(f.workingCta || ''),
                  workingBullets:  String(f.workingBullets || ''),
                  workingEditorHtml: String(f.workingEditorHtml || ''),
                  workingIndentH: String(f.workingIndentH || ''),
                  workingIndentV: String(f.workingIndentV || '')
                };

                applyTranslatedFields_(fields);

                // Use NORMALIZED HTML for baseline (Tiptap normalizes on parse)
                var normalizedFields = {
                  workingHeadline: fields.workingHeadline,
                  workingSubhead: fields.workingSubhead,
                  workingCta: fields.workingCta,
                  workingBullets: fields.workingBullets,
                  workingEditorHtml: (typeof window.__ARTSTART_GET_EDITOR_HTML__ === 'function')
                    ? window.__ARTSTART_GET_EDITOR_HTML__()
                    : fields.workingEditorHtml,
                  workingIndentH: fields.workingIndentH,
                  workingIndentV: fields.workingIndentV
                };

                translationsDb = translationsDb || {};
                translationsDb[keyUpper] = translationsDb[keyUpper] || {};
                translationsDb[keyUpper].fields = normalizedFields;

                // Respect returned human/machine if present; default to machine.
                var isHuman = !!(payload && payload.human === true);
                translationsDb[keyUpper].human = isHuman;
                translationsDb[keyUpper].edited = isHuman;

                try { setLangBaseline_(keyUpper, normalizedFields); } catch (_eBL1) {}
                try { saveLangState_(jobIdNow2, keyUpper, isHuman ? 'human' : 'machine'); } catch (_eST1) {}

                updateLangDot_();
              })
              .catch(function () {
                // silent; we fall back to EN-only hydration below
              });
          }
        } catch (_eFT0) {}
      }
    }

    if (!usedTranslation) {
      // Only hydrate base-language fields when base language is active
      if (activeLanguage === baseLanguage) {
        console.log('[populateJob] Loading English base content');

        // Check localStorage for recent base-language draft (prevents stale backend data from overwriting)
        var localBaseDraft = null;
        try {
          var jobKeyBase = (job && (job.jobId || job.ascendJobId)) || getJobIdFromQuery();
          localBaseDraft = loadLangDraft_(jobKeyBase, baseLanguage);
          if (localBaseDraft && localBaseDraft.fields) {
            console.log('[populateJob] Found localStorage draft for base language');
          }
        } catch (_eLocalBase) {}

        // Populate editor if available, otherwise legacy fields
        // Prefer localStorage draft over backend data (localStorage is always more recent after a save)
        var baseFields;
        if (localBaseDraft && localBaseDraft.fields && localBaseDraft.fields.workingEditorHtml) {
          console.log('[populateJob] Using localStorage draft for base content');
          baseFields = localBaseDraft.fields;
        } else {
          baseFields = {
            workingHeadline: job.workingHeadline || '',
            workingSubhead:  job.workingSubhead  || '',
            workingCta:      job.workingCta      || '',
            workingBullets:  job.workingBullets  || '',
            workingEditorHtml: job.workingEditorHtml || ''
          };
        }
        console.log('[populateJob] baseFields.workingEditorHtml:', baseFields.workingEditorHtml ? baseFields.workingEditorHtml.substring(0, 200) : '(empty)');

        if (typeof window.__ARTSTART_SET_EDITOR_HTML__ === 'function') {
          // Mark that populateJob is handling content, so populateEditorFromJob won't overwrite
          window.__ARTSTART_POPULATE_JOB_RAN__ = true;

          // Prefer stored HTML if available (preserves formatting), otherwise build from fields
          var html = baseFields.workingEditorHtml;
          if (!html && typeof window.__ARTSTART_FIELDS_TO_HTML__ === 'function') {
            html = window.__ARTSTART_FIELDS_TO_HTML__(baseFields);
            console.log('[populateJob] Built HTML from fields:', html ? html.substring(0, 200) : '(empty)');
          }
          if (html) {
            console.log('[populateJob] Setting editor HTML');
            window.__ARTSTART_SET_EDITOR_HTML__(html);

            // Set baseline for English using normalized HTML from editor
            // This prevents false "changed" detection when returning from translations
            try {
              var normalizedHtml = (typeof window.__ARTSTART_GET_EDITOR_HTML__ === 'function')
                ? window.__ARTSTART_GET_EDITOR_HTML__()
                : html;
              var normalizedBaseFields = {
                workingHeadline: baseFields.workingHeadline || '',
                workingSubhead: baseFields.workingSubhead || '',
                workingCta: baseFields.workingCta || '',
                workingBullets: baseFields.workingBullets || '',
                workingEditorHtml: normalizedHtml,
                workingIndentH: baseFields.workingIndentH || '',
                workingIndentV: baseFields.workingIndentV || ''
              };
              setLangBaseline_(baseLanguage, normalizedBaseFields);
              console.log('[populateJob] Set baseline for English with normalized HTML');
            } catch (_eBaselineEN) {
              console.log('[populateJob] Failed to set English baseline:', _eBaselineEN);
            }
          }
        } else {
          // Legacy field fallback
          var hEl = document.getElementById('working-headline'); if (hEl) hEl.value = baseFields.workingHeadline;
          var sEl = document.getElementById('working-subhead');  if (sEl) sEl.value = baseFields.workingSubhead;
          var cEl = document.getElementById('working-cta');      if (cEl) cEl.value = baseFields.workingCta;
          var bEl = document.getElementById('working-bullets');  if (bEl) bEl.value = baseFields.workingBullets;
        }

        // Cache base-language translatable text for non-EN→non-EN switching logic
        try {
          saveBaseText_(jobIdNow, baseFields);
        } catch (_eBaseCache) {}

        // Use localStorage values for metadata fields if available, otherwise backend
        var localWebsite = (localBaseDraft && localBaseDraft.fields && localBaseDraft.fields.workingWebsite) || '';
        var localEmail = (localBaseDraft && localBaseDraft.fields && localBaseDraft.fields.workingEmail) || '';
        var localNotes = (localBaseDraft && localBaseDraft.fields && localBaseDraft.fields.workingNotes) || '';

        var websiteEl = document.getElementById('working-website');
        if (websiteEl) websiteEl.value = localWebsite || job.workingWebsite || '';

        var emailEl = document.getElementById('working-email');
        if (emailEl) emailEl.value = localEmail || job.workingEmail || '';

        // Notes: prefer localStorage, then workingNotes, fallback to intake notes
        var notesEl = document.getElementById('working-notes');
        if (notesEl) notesEl.value = localNotes || job.workingNotes || job.notes || job.intakeNotes || '';
      } else {
        // Non-EN is active, but we had no cached translation fields to apply.
        // Do NOT leave the UI blank — hydrate by:
        //   1) local draft (human) if present
        //   2) otherwise auto-request machine translation ONCE per job+lang per page load
        try {
          var jobKeyHydrate = (job && (job.jobId || job.ascendJobId)) || getJobIdFromQuery();
          var langHydrate = String(activeLanguage || '').trim().toUpperCase();
          var guardKey = String(jobKeyHydrate || '') + ':' + langHydrate;

          // Prefer local draft if it exists (human-edited)
          var dHyd = loadLangDraft_(jobKeyHydrate, langHydrate);
          if (dHyd && dHyd.fields) {
            applyTranslatedFields_(dHyd.fields);
            usedTranslation = true;
            updateLangDot_();
          } else if (!__ARTSTART_AUTOTRANSLATE_DONE__[guardKey]) {
            __ARTSTART_AUTOTRANSLATE_DONE__[guardKey] = true;
            __ARTSTART_TRANSLATION_ACTION__ = true;
            retranslateLanguage_(langHydrate);
          }
        } catch (_eHyd) {}
      }
    }

    // Indent/margin settings - always restore regardless of language
    // These are language-independent display settings
    // Prefer localStorage values over backend (localStorage is always more recent after a save)
    var indentHEl = document.getElementById('toolbar-indent-h');
    var indentVEl = document.getElementById('toolbar-indent-v');
    var localIndentDraft = null;
    try {
      var jobKeyIndent = (job && (job.jobId || job.ascendJobId)) || getJobIdFromQuery();
      localIndentDraft = loadLangDraft_(jobKeyIndent, baseLanguage);
    } catch (_eIndent) {}

    var savedIndentH = (localIndentDraft && localIndentDraft.fields && localIndentDraft.fields.workingIndentH) || job.workingIndentH;
    var savedIndentV = (localIndentDraft && localIndentDraft.fields && localIndentDraft.fields.workingIndentV) || job.workingIndentV;

    if (indentHEl && savedIndentH) {
      indentHEl.value = savedIndentH;
      indentHEl.dispatchEvent(new Event('input'));
    }
    if (indentVEl && savedIndentV) {
      indentVEl.value = savedIndentV;
      indentVEl.dispatchEvent(new Event('input'));
    }

    // Mirror text into canvas for scale only
    syncCanvasTextFromFields();
  }

  function setSaveStatus(text) {
    var el = document.getElementById('artstart-save-status');
    if (!el) return;
    el.textContent = text;
  }

  // ---------- Dave status helpers ----------

  function setDaveStatusHeader(text) {
    var el = document.getElementById('status-dave-header');
    if (el) el.textContent = text;
  }

  function setDaveStatusBody(text) {
    var el = document.getElementById('status-dave');
    if (el) el.textContent = text;
  }

  function refreshDaveStatus(jobId) {
    if (!jobId) return;

    setDaveStatusHeader('Dave (courier)');
    setDaveStatusBody('Checking task status…');

    var url = ARTSTART_API_BASE +
      '?action=getDaveStatusForJob&jobId=' +
      encodeURIComponent(jobId);

    fetch(url)
      .then(function (resp) { return resp.json(); })
      .then(function (data) {
        if (!data || data.success === false) {
          setDaveStatusBody('Dave status unavailable.');
          return;
        }

        if (!data.hasTask) {
          setDaveStatusBody('No courier task yet for this job.');
          return;
        }

        var t = data.task || {};
        var statusLabel = (t.Status || 'unknown').toString();

        // Header: "Dave – queued", "Dave – running", etc.
        setDaveStatusHeader('Dave – ' + statusLabel);

        var bits = [];
        if (t.Type) bits.push(t.Type);
        if (t.DeviceId) bits.push('Device: ' + t.DeviceId);
        if (t.RunDate) bits.push('Run: ' + t.RunDate);
        if (t.LastError) bits.push('Error: ' + t.LastError);

        setDaveStatusBody(bits.join(' • ') || 'Task recorded.');
      })
      .catch(function () {
        setDaveStatusBody('Dave status unavailable.');
      });
  }

  function buildDraftPayload(jobId) {
    // Get content from Tiptap editor if available, otherwise fall back to legacy fields
    var editorFields = { workingHeadline: '', workingSubhead: '', workingCta: '', workingBullets: '' };

    if (typeof window.__ARTSTART_HTML_TO_FIELDS__ === 'function') {
      editorFields = window.__ARTSTART_HTML_TO_FIELDS__();
    } else {
      // Legacy fallback (fields may not exist in new UI)
      var h = document.getElementById('working-headline');
      var s = document.getElementById('working-subhead');
      var c = document.getElementById('working-cta');
      var b = document.getElementById('working-bullets');
      if (h) editorFields.workingHeadline = h.value || '';
      if (s) editorFields.workingSubhead = s.value || '';
      if (c) editorFields.workingCta = c.value || '';
      if (b) editorFields.workingBullets = b.value || '';
    }

    // Also store the full editor JSON for future use
    var editorJson = '';
    if (typeof window.__ARTSTART_GET_EDITOR_JSON__ === 'function') {
      try {
        editorJson = JSON.stringify(window.__ARTSTART_GET_EDITOR_JSON__());
      } catch (e) {}
    }

    return {
      jobId: jobId,
      workingHeadline: editorFields.workingHeadline,
      workingSubhead: editorFields.workingSubhead,
      workingCta: editorFields.workingCta,
      workingBullets: editorFields.workingBullets,
      workingEditorHtml: editorFields.workingEditorHtml || '', // Preserve rich HTML content
      workingEditorJson: editorJson, // JSON backup for rich content
      workingWebsite: (document.getElementById('working-website') || {}).value || '',
      workingEmail: (document.getElementById('working-email') || {}).value || '',
      workingNotes: (document.getElementById('working-notes') || {}).value || '',

      // Indent/margin settings - send actual value (empty string if not set)
      // Don't default to '0' - that prevents distinguishing "user saved 0" from "nothing saved"
      workingIndentH: (document.getElementById('toolbar-indent-h') || {}).value || '',
      workingIndentV: (document.getElementById('toolbar-indent-v') || {}).value || '',

      // QR association (FileRoom)
      qrDriveFileId: (document.getElementById('qrDriveFileId') || {}).value || '',
      qrOpenUrl: (document.getElementById('qrOpenUrl') || {}).value || '',
      qrDestinationUrl: (document.getElementById('qrPayloadText') || {}).value || ''
    };
  }

  // Expose saveDraft globally for the Tiptap module
  window.saveDraft = saveDraft;

function saveDraft(jobId, langOverride) {
  setSaveStatus('Saving…');

  var langToSave = langOverride || activeLanguage;

  var payload = buildDraftPayload(jobId);

  console.log('[saveDraft] Payload workingBullets:', payload.workingBullets);
  console.log('[saveDraft] Payload workingEditorHtml length:', (payload.workingEditorHtml || '').length);
  console.log('[saveDraft] Payload workingEditorHtml preview:', (payload.workingEditorHtml || '').substring(0, 300));

  var isBase = (langToSave === baseLanguage);

// Guard: on unload, never persist a blank Working Draft snapshot.
// This prevents "Big Save" from clobbering a language with empty fields during boot/hydration races.
try {
  var h0 = String((payload && payload.workingHeadline) || '').trim();
  var s0 = String((payload && payload.workingSubhead) || '').trim();
  var c0 = String((payload && payload.workingCta) || '').trim();
  var b0 = String((payload && payload.workingBullets) || '').trim();
  var html0 = String((payload && payload.workingEditorHtml) || '').trim();

  // If content is blank (no legacy fields AND editor HTML is empty/trivial), bail out.
  // Allow any HTML longer than a bare paragraph tag through.
  var hasEditorContent = html0 && html0.length > 12;
  if (!h0 && !s0 && !c0 && !b0 && !hasEditorContent) {
    return;
  }
} catch (_eBlank0) {}

  // Non-EN saves are translation-only: never persist EN-only meta fields or QR fields per-language.
  // But DO include indents - they are per-language (German is longer!)
  if (!isBase) {
    payload = {
      jobId: payload.jobId,
      workingHeadline: payload.workingHeadline,
      workingSubhead: payload.workingSubhead,
      workingCta: payload.workingCta,
      workingBullets: payload.workingBullets,
      workingEditorHtml: payload.workingEditorHtml,
      workingIndentH: payload.workingIndentH,
      workingIndentV: payload.workingIndentV
    };

    // If nothing changed vs baseline, do NOT mark human or persist drafts.
    try {
      if (!langHasChangedFromBaseline_(langToSave, payload)) {
        setSaveStatus('Saved');
        updateLangDot_();
        return Promise.resolve({ success: true, skipped: true });
      }
    } catch (_e0) {}
  }

  // Trim empty QR params on base saves to reduce URL length and avoid backend confusion.
  if (isBase) {
    if (!payload.qrDriveFileId && !payload.qrOpenUrl && !payload.qrDestinationUrl) {
      delete payload.qrDriveFileId;
      delete payload.qrOpenUrl;
      delete payload.qrDestinationUrl;
    }
  }

  var baseUrl =
    ARTSTART_API_BASE +
    '?action=' + (isBase ? 'updateArtStartDraftFields' : 'updateArtStartTranslatedFields') +
    (isBase ? '' : ('&lang=' + encodeURIComponent(langToSave)));

  // Build URL with payload as query params
  var url = baseUrl;
  Object.keys(payload).forEach(function (key) {
    var value = payload[key];
    url += '&' + encodeURIComponent(key) + '=' + encodeURIComponent(value);
  });

  // If URL is too long, use hidden iframe form POST (avoids CORS preflight unlike fetch POST)
  // Lowered threshold from 7500 to 4000 - Google's redirect adds auth tokens that inflate URL further
  if (url.length > 4000) {
    return new Promise(function (resolve, reject) {
      var frameName = 'artstart_save_frame_' + Date.now();
      var iframe = document.createElement('iframe');
      iframe.name = frameName;
      iframe.style.display = 'none';
      document.body.appendChild(iframe);

      var form = document.createElement('form');
      form.method = 'POST';
      form.action = baseUrl;
      form.target = frameName;
      form.style.display = 'none';

      Object.keys(payload).forEach(function (key) {
        var input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = payload[key];
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();

      // Can't read cross-origin iframe response, assume success after delay
      setTimeout(function () {
        try { document.body.removeChild(form); } catch (e) {}
        try { document.body.removeChild(iframe); } catch (e) {}
        resolve({ ok: true, iframe: true });
      }, 1500);
    }).then(function (data) {
      // Track human edit for non-base languages
      if (!isBase) {
        translationsDb = translationsDb || {};
        translationsDb[langToSave] = translationsDb[langToSave] || {};
        translationsDb[langToSave].human = true;
        translationsDb[langToSave].edited = true;
        translationsDb[langToSave].at = (new Date()).toISOString();
        translationsDb[langToSave].fields = translationsDb[langToSave].fields || {};
        translationsDb[langToSave].fields.workingHeadline = payload.workingHeadline || '';
        translationsDb[langToSave].fields.workingSubhead = payload.workingSubhead || '';
        translationsDb[langToSave].fields.workingCta = payload.workingCta || '';
        translationsDb[langToSave].fields.workingBullets = payload.workingBullets || '';
        translationsDb[langToSave].fields.workingEditorHtml = payload.workingEditorHtml || '';
        translationsDb[langToSave].fields.workingIndentH = payload.workingIndentH || '';
        translationsDb[langToSave].fields.workingIndentV = payload.workingIndentV || '';
        try { saveLangState_(jobId, langToSave, 'human'); } catch (_e) {}
        try { saveLangDraft_(jobId, langToSave, translationsDb[langToSave].fields); } catch (_e2) {}
        try { setLangBaseline_(langToSave, translationsDb[langToSave].fields); } catch (_e3) {}
        if (langToSave === activeLanguage) updateLangDot_();
      } else {
        // For base language, backup to localStorage (prevents stale backend data on refresh)
        try {
          var baseFields = {
            workingHeadline: payload.workingHeadline || '',
            workingSubhead: payload.workingSubhead || '',
            workingCta: payload.workingCta || '',
            workingBullets: payload.workingBullets || '',
            workingEditorHtml: payload.workingEditorHtml || '',
            workingWebsite: payload.workingWebsite || '',
            workingEmail: payload.workingEmail || '',
            workingNotes: payload.workingNotes || '',
            workingIndentH: payload.workingIndentH || '',
            workingIndentV: payload.workingIndentV || '',
            savedAt: (new Date()).toISOString()
          };
          saveLangDraft_(jobId, baseLanguage, baseFields);
        } catch (_eBase) {}
      }
      setSaveStatus('Saved');
      return { success: true, data: data };
    });
  }

  // Normal fetch for shorter URLs
  console.log('[saveDraft] Fetching URL length:', url.length);
  return fetch(url)
    .then(function (r) {
      console.log('[saveDraft] Response status:', r.status, r.statusText);
      if (!r.ok) {
        throw new Error('HTTP ' + r.status + ': ' + r.statusText);
      }
      return r.json();
    })
    .then(function (data) {
      console.log('[saveDraft] Response data:', data);
      // Backend returns { ok: true } on success
      if (!data || data.ok === false || data.success === false) {
        console.warn('ArtStart saveDraft: backend error', data);
        setSaveStatus('Save error');
        return { success: false, data: data };
      }

      // Track human edit state deterministically (for the language we actually saved)
      if (!isBase) {
        translationsDb = translationsDb || {};
        translationsDb[langToSave] = translationsDb[langToSave] || {};
        translationsDb[langToSave].human = true;
        translationsDb[langToSave].edited = true;
        translationsDb[langToSave].at = (new Date()).toISOString();
        translationsDb[langToSave].fields = translationsDb[langToSave].fields || {};
        var base = window.__ARTSTART_BASE_DRAFT_CACHE__ || {};
        translationsDb[langToSave].fields.workingHeadline = payload.workingHeadline || '';
        translationsDb[langToSave].fields.workingSubhead  = payload.workingSubhead  || '';
        translationsDb[langToSave].fields.workingCta      = payload.workingCta      || '';
        translationsDb[langToSave].fields.workingBullets  = payload.workingBullets  || '';
        translationsDb[langToSave].fields.workingEditorHtml = payload.workingEditorHtml || '';
        // Per-language indents
        translationsDb[langToSave].fields.workingIndentH = payload.workingIndentH || '';
        translationsDb[langToSave].fields.workingIndentV = payload.workingIndentV || '';

        // UI fallback rule: never show blanks if EN exists.
        if (!translationsDb[langToSave].fields.workingHeadline) translationsDb[langToSave].fields.workingHeadline = base.workingHeadline || '';
        if (!translationsDb[langToSave].fields.workingSubhead)  translationsDb[langToSave].fields.workingSubhead  = base.workingSubhead  || '';
        if (!translationsDb[langToSave].fields.workingCta)      translationsDb[langToSave].fields.workingCta      = base.workingCta      || '';
        if (!translationsDb[langToSave].fields.workingBullets)  translationsDb[langToSave].fields.workingBullets  = base.workingBullets  || '';
        if (!translationsDb[langToSave].fields.workingEditorHtml) translationsDb[langToSave].fields.workingEditorHtml = base.workingEditorHtml || '';

        // Persist human state so async refreshes can't revert it.
        try { saveLangState_(jobId, langToSave, 'human'); } catch (_e) {}

        // Persist the draft locally so fetchJob() can't overwrite it while the network save catches up.
        try { saveLangDraft_(jobId, langToSave, translationsDb[langToSave].fields); } catch (_e2) {}

        // Baseline becomes the human text (so subsequent edits can be detected).
        try { setLangBaseline_(langToSave, translationsDb[langToSave].fields); } catch (_e3) {}

        // Only update the UI indicator if we saved the currently viewed language
        if (langToSave === activeLanguage) updateLangDot_();
      } else {
        // For base language (English), also backup to localStorage
        // This prevents stale backend data from overwriting recent saves on page refresh
        try {
          var baseFields = {
            workingHeadline: payload.workingHeadline || '',
            workingSubhead: payload.workingSubhead || '',
            workingCta: payload.workingCta || '',
            workingBullets: payload.workingBullets || '',
            workingEditorHtml: payload.workingEditorHtml || '',
            workingWebsite: payload.workingWebsite || '',
            workingEmail: payload.workingEmail || '',
            workingNotes: payload.workingNotes || '',
            workingIndentH: payload.workingIndentH || '',
            workingIndentV: payload.workingIndentV || '',
            savedAt: (new Date()).toISOString()
          };
          saveLangDraft_(jobId, baseLanguage, baseFields);
        } catch (_eBase) {}
      }

      setSaveStatus('Saved');
      return { success: true, data: data };
    })
    .catch(function (err) {
      console.warn('ArtStart saveDraft: request failed', err);
      setSaveStatus('Save error');
      return { success: false, error: String(err) };
    });
}

  // Prevent duplicate listener attachment across fetchJob() refreshes.
  // fetchJob() can be called repeatedly (language switching, refreshes, etc.).
  // Guard to prevent duplicate blur / unload listeners across refreshes
  var __ARTSTART_BLUR_LISTENERS_JOB__ = window.__ARTSTART_BLUR_LISTENERS_JOB__ || '';

  function attachBlurListeners(jobId) {
    // Already attached for this job → do nothing.
    if (jobId && __ARTSTART_BLUR_LISTENERS_JOB__ === String(jobId)) {
      return;
    }
    __ARTSTART_BLUR_LISTENERS_JOB__ = String(jobId || '');
    window.__ARTSTART_BLUR_LISTENERS_JOB__ = __ARTSTART_BLUR_LISTENERS_JOB__;

    var debounceTimer = null;
    var DEBOUNCE_MS = 1500;

    // Language safety: snapshot the language at the moment of edit so debounce/unload cannot "follow" the dropdown.
    var lastEditedLanguage = null;
    var pendingDebounceLanguage = null;

    function scheduleAutosave(langSnapshot) {
      // If we are applying a machine translation / reset, do NOT autosave on blur.
      if (__ARTSTART_TRANSLATION_ACTION__ === true) return;

      setSaveStatus('Editing…');

      var langToSave = (langSnapshot || activeLanguage);
      lastEditedLanguage = langToSave;
      pendingDebounceLanguage = langToSave;

      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      debounceTimer = setTimeout(function () {
        debounceTimer = null;
        var langFire = pendingDebounceLanguage || lastEditedLanguage || activeLanguage;
        pendingDebounceLanguage = null;
        saveDraft(jobId, langFire);
      }, DEBOUNCE_MS);
    }

    ['working-headline', 'working-subhead', 'working-cta', 'working-bullets', 'working-website', 'working-email', 'working-notes']
      .forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;

        el.addEventListener('input', function () {
          // Keep the canvas in sync while typing
          syncCanvasTextFromFields();

          // Language snapshot at the moment of edit:
          // - Translation fields follow the dropdown
          // - EN-only meta fields always save as baseLanguage
          var langSnapshot =
            (id === 'working-headline' || id === 'working-subhead' || id === 'working-cta' || id === 'working-bullets')
              ? activeLanguage
              : baseLanguage;

          // Debounced autosave while user pauses
          scheduleAutosave(langSnapshot);
        });

        el.addEventListener('blur', function () {
          // On explicit field exit, ensure a save happens promptly
          var langSnapshot =
            (id === 'working-headline' || id === 'working-subhead' || id === 'working-cta' || id === 'working-bullets')
              ? activeLanguage
              : baseLanguage;

          scheduleAutosave(langSnapshot);
        });
      });

    // Indent fields use a separate minimal save (avoids huge URL from workingEditorHtml)
    var indentDebounceTimer = null;
    function saveIndentsOnly() {
      var indentH = (document.getElementById('toolbar-indent-h') || {}).value || '';
      var indentV = (document.getElementById('toolbar-indent-v') || {}).value || '';

      var url = ARTSTART_API_BASE +
        '?action=updateArtStartDraftFields' +
        '&jobId=' + encodeURIComponent(jobId) +
        '&workingIndentH=' + encodeURIComponent(indentH) +
        '&workingIndentV=' + encodeURIComponent(indentV);

      console.log('[saveIndentsOnly] URL length:', url.length);

      fetch(url)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data && (data.ok || data.success)) {
            setSaveStatus('Saved');
          } else {
            console.warn('Indent save error:', data);
            setSaveStatus('Save error');
          }
        })
        .catch(function (err) {
          console.warn('Indent save failed:', err);
          setSaveStatus('Save error');
        });
    }

    ['toolbar-indent-h', 'toolbar-indent-v'].forEach(function (id) {
      var el = document.getElementById(id);
      console.log('[attachBlurListeners] Indent element', id, ':', el ? 'found' : 'NOT FOUND');
      if (!el) return;

      el.addEventListener('input', function () {
        console.log('[indent input]', id, 'value:', el.value);
        setSaveStatus('Editing…');
        if (indentDebounceTimer) clearTimeout(indentDebounceTimer);
        indentDebounceTimer = setTimeout(saveIndentsOnly, 1500);
      });

      el.addEventListener('change', function () {
        console.log('[indent change]', id, 'value:', el.value);
        setSaveStatus('Editing…');
        if (indentDebounceTimer) clearTimeout(indentDebounceTimer);
        indentDebounceTimer = setTimeout(saveIndentsOnly, 1500);
      });
    });

    function finalSave() {
      try {
        // If there is a pending debounce, flush it and save immediately.
        if (debounceTimer) {
          clearTimeout(debounceTimer);
          debounceTimer = null;
        }

        var langToSave = pendingDebounceLanguage || lastEditedLanguage || activeLanguage;

        var payload = buildDraftPayload(jobId);

        var isBase = (langToSave === baseLanguage);

        // Non-EN unload saves are translation-only: never persist EN-only meta fields or QR fields per-language.
        if (!isBase) {
          payload = {
            jobId: payload.jobId,
            workingHeadline: payload.workingHeadline,
            workingSubhead: payload.workingSubhead,
            workingCta: payload.workingCta,
            workingBullets: payload.workingBullets,
            workingEditorHtml: payload.workingEditorHtml
          };
        }

        // Trim empty QR params on base unload saves to reduce URL length.
        if (isBase) {
          if (!payload.qrDriveFileId && !payload.qrOpenUrl && !payload.qrDestinationUrl) {
            delete payload.qrDriveFileId;
            delete payload.qrOpenUrl;
            delete payload.qrDestinationUrl;
          }
        }

        // IMPORTANT: Apps Script endpoints are querystring-driven in this app.
        // On unload, put the payload in the URL (like saveDraft does), not the POST body.
        var url =
          ARTSTART_API_BASE +
          '?action=' + (isBase ? 'updateArtStartDraftFields' : 'updateArtStartTranslatedFields') +
          (isBase ? '' : ('&lang=' + encodeURIComponent(langToSave)));

        Object.keys(payload).forEach(function (key) {
          var value = payload[key];
          url += '&' + encodeURIComponent(key) + '=' + encodeURIComponent(value);
        });

        if (navigator && typeof navigator.sendBeacon === 'function') {
          // sendBeacon is unload-safe, but it POSTs; that's fine because our data is now in the URL.
          var blob = new Blob([''], { type: 'text/plain' });
          navigator.sendBeacon(url, blob);
        } else {
          // Fallback: synchronous GET on unload
          var xhr = new XMLHttpRequest();
          xhr.open('GET', url, false);
          xhr.send(null);
        }

        // Reset to English on refresh: clear language selection so reload starts with base language.
        // The non-EN content was just saved, so user can switch back to it after reload.
        // This eliminates race conditions between sendBeacon completing and fetchJob returning stale data.
        if (!isBase) {
          try {
            window.localStorage.removeItem(LANG_STORAGE_PREFIX + jobId);
          } catch (_eClr) {}
        }
      } catch (e) {
        // Nothing useful to do during unload.
      }
    }

    window.addEventListener('beforeunload', finalSave);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        finalSave();
      }
    });
  }

  function fetchJsonWithTimeout_(url, timeoutMs) {
    var ms = (typeof timeoutMs === 'number' && timeoutMs > 0) ? timeoutMs : 25000;

    // AbortController supported in modern browsers; fall back to normal fetch if missing.
    var ctrl = null;
    var timer = null;

    try {
      if (typeof AbortController === 'function') {
        ctrl = new AbortController();
        timer = setTimeout(function () {
          try { ctrl.abort(); } catch (e) {}
        }, ms);
      }
    } catch (e2) { ctrl = null; }

    var opts = ctrl ? { signal: ctrl.signal } : {};
    // Be explicit; we’re on GitHub Pages calling Apps Script.
    opts.cache = 'no-store';
    opts.credentials = 'omit';

    return fetch(url, opts)
      .then(function (r) {
        // Don’t assume JSON; Apps Script can return HTML on auth/error.
        return r.text().then(function (txt) {
          var data = null;
          try { data = JSON.parse(txt); } catch (e) {
            var err = new Error('Non-JSON response from API');
            err._raw = txt;
            err._status = r.status;
            throw err;
          }
          return data;
        });
      })
      .finally(function () {
        if (timer) {
          try { clearTimeout(timer); } catch (e3) {}
        }
      });
  }

  // Fallback loader: XHR uses a different network path than fetch() and can succeed when fetch stalls.
  function fetchJsonViaXhr_(url, timeoutMs) {
    var ms = (typeof timeoutMs === 'number' && timeoutMs > 0) ? timeoutMs : 25000;

    return new Promise(function (resolve, reject) {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.timeout = ms;

        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;

          var status = xhr.status || 0;
          var txt = xhr.responseText || '';

          if (status >= 200 && status < 300) {
            try {
              resolve(JSON.parse(txt));
            } catch (e) {
              var err = new Error('Non-JSON response from API');
              err._raw = txt;
              err._status = status;
              reject(err);
            }
            return;
          }

          var err2 = new Error('HTTP ' + status);
          err2._raw = txt;
          err2._status = status;
          reject(err2);
        };

        xhr.ontimeout = function () {
          var errT = new Error('XHR timeout');
          errT.name = 'AbortError';
          reject(errT);
        };

        xhr.onerror = function () {
          reject(new Error('XHR network error'));
        };

        xhr.send(null);
      } catch (e2) {
        reject(e2);
      }
    });
  }

  function fetchJob(jobId) {
    currentJobId = jobId || '';
    clearError();
    setSaveStatus('Loading job…');

    var url = ARTSTART_API_BASE + '?action=getArtStartJob&jobId=' + encodeURIComponent(jobId);

    // DEBUG: show the exact endpoint being called
    try { console.log('ArtStart fetchJob URL:', url); } catch (_e0) {}

    fetchJsonWithTimeout_(url, 25000)
      .catch(function (err) {
        // If fetch() timed out / got stuck, try XHR as a fallback.
        try {
          if (err && String(err.name || '').toLowerCase().indexOf('abort') !== -1) {
            return fetchJsonViaXhr_(url, 25000);
          }
        } catch (_e0b) {}
        throw err;
      })
      .then(function (json) {
        if (!json || !json.ok) {
          throw new Error((json && json.error) || 'Unknown error');
        }

        // DEBUG: inspect the job payload for MediaType / mediaType
        try {
          console.log('ArtStart job payload:', json.job);
          if (json.job) {
            console.log(
              'MediaType fields:',
              json.job.MediaType,
              json.job.mediaType,
              json.job.media_type
            );
          }
        } catch (e) {
          // ignore
        }

        var effectiveJobId = (json.job && (json.job.jobId || json.job.ascendJobId)) || jobId;

        populateJob(json.job);
        attachBlurListeners(effectiveJobId);
        if (ARTSTART_ENABLE_DAVE_STATUS === true) {
          refreshDaveStatus(effectiveJobId);
        }
        setSaveStatus('Autosave ready.');

        // Notify Tiptap module that job data is ready
        if (typeof window.__ARTSTART_ON_JOB_LOADED__ === 'function') {
          window.__ARTSTART_ON_JOB_LOADED__(json.job);
        }
      })
      .catch(function (err) {
        console.error('Error loading job', err);

        // If the API returned HTML (common when auth/session breaks), show a useful clue.
        try {
          if (err && err._raw) {
            console.warn('ArtStart raw API response (first 300 chars):', String(err._raw).slice(0, 300));
          }
        } catch (_e2) {}

        var msg = 'We couldn’t load that job.';
        try {
          if (err && String(err.name || '').toLowerCase().indexOf('abort') !== -1) {
            msg = 'Timed out contacting AdBuilder API (network/auth/CORS).';
          } else if (err && err._status) {
            msg = 'AdBuilder API error (' + err._status + ').';
          } else if (err && err.message) {
            msg = 'AdBuilder load error: ' + err.message;
          }
        } catch (_e3) {}

        setError(msg);
        setSaveStatus('Load error');
      });
  }

  // Dev-only hook so we can drive the UI from the console
  window.artStartDebug = window.artStartDebug || {};
  window.artStartDebug.populateJob = populateJob;
  window.artStartDebug.attachBlurListeners = attachBlurListeners;

  // =========================================
  // ASSETS TOGGLE (QR / Images)
  // =========================================

  // Library API for fetching linked images
  var LIBRARY_API_BASE = window.LIBRARY_API_BASE || 'https://script.google.com/macros/s/AKfycbwNeiZT3D38GzWODUGVW10WDFxZJV2PRZ97f7U8zn7otd13Rxvm6fpWKp0nN-pRYlEs/exec';

  // Assets mode: 'qr' or 'images'
  var assetsMode_ = 'qr';

  // Cache for linked images
  var linkedImages_ = [];

  // Manifest cache for looking up filenames
  var manifestCache_ = null;
  var manifestLoading_ = false;

  function loadManifest_(callback) {
    if (manifestCache_) {
      callback(manifestCache_);
      return;
    }
    if (manifestLoading_) {
      // Wait and retry
      setTimeout(function() { loadManifest_(callback); }, 100);
      return;
    }
    manifestLoading_ = true;
    fetch('../../library/library-manifest.json')
      .then(function(res) { return res.json(); })
      .then(function(data) {
        // Build lookup by asset id
        manifestCache_ = {};
        if (data && data.assets) {
          data.assets.forEach(function(a) {
            manifestCache_[a.id] = a;
          });
        }
        manifestLoading_ = false;
        callback(manifestCache_);
      })
      .catch(function(err) {
        console.error('[ArtStart] Failed to load manifest:', err);
        manifestLoading_ = false;
        manifestCache_ = {};
        callback(manifestCache_);
      });
  }

  function setAssetsMode_(mode) {
    assetsMode_ = mode;

    // Update toggle buttons
    document.querySelectorAll('.artstart-assets-btn').forEach(function(btn) {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });

    // Show/hide panels
    var qrPanel = document.getElementById('artstart-qr-panel');
    var imagesPanel = document.getElementById('artstart-images-panel');
    if (qrPanel) qrPanel.style.display = mode === 'qr' ? '' : 'none';
    if (imagesPanel) imagesPanel.style.display = mode === 'images' ? '' : 'none';

  }

  function initAssetsToggle_() {
    // Load images immediately on init (no lag when switching tabs)
    loadLinkedImages_();
    var toggle = document.getElementById('artstart-assets-toggle');
    if (!toggle) return;

    toggle.addEventListener('click', function(e) {
      var btn = e.target.closest('.artstart-assets-btn');
      if (!btn || btn.classList.contains('is-active')) return;
      setAssetsMode_(btn.dataset.mode);
    });
  }

  function loadLinkedImages_() {
    var jobId = getJobIdFromQuery();
    if (!jobId) {
      renderLinkedImages_([]);
      return;
    }

    var callbackName = '__artstartLinkedImagesCallback_' + Date.now();

    window[callbackName] = function(response) {
      try {
        var assets = (response && response.data && response.data.assets) || [];
        linkedImages_ = assets;
        renderLinkedImages_(assets);
      } catch (e) {
        console.error('[ArtStart] Error loading linked images:', e);
        renderLinkedImages_([]);
      }
      delete window[callbackName];
    };

    var url = new URL(LIBRARY_API_BASE);
    url.searchParams.set('action', 'listJobAssets');
    url.searchParams.set('job_id', 'ARTSTART:' + jobId);
    url.searchParams.set('callback', callbackName);
    url.searchParams.set('_', Date.now());

    var script = document.createElement('script');
    script.src = url.toString();
    script.onerror = function() {
      delete window[callbackName];
      renderLinkedImages_([]);
    };
    document.head.appendChild(script);
  }

  function renderLinkedImages_(assets) {
    var scroll = document.getElementById('artstart-images-scroll');
    var addBtn = document.getElementById('artstart-images-add-btn');
    var listEl = document.getElementById('artstart-images-list');
    var clearBtn = document.getElementById('artstart-images-clear');
    var stage = document.getElementById('artstart-images-stage');
    if (!scroll) return;

    scroll.innerHTML = '';

    if (!assets || assets.length === 0) {
      scroll.style.display = 'none';
      if (addBtn) addBtn.style.display = '';
      if (listEl) listEl.innerHTML = '&nbsp;'; // Empty but maintains height
      if (clearBtn) clearBtn.style.display = 'none';
      if (stage) stage.classList.remove('has-qr');
      return;
    }

    // Load manifest to get proper filenames
    loadManifest_(function(manifest) {
      scroll.style.display = 'flex';
      if (addBtn) addBtn.style.display = 'none';

      // Get filenames from manifest (fallback to asset_id)
      var fileNames = assets.map(function(a) {
        var m = manifest[a.asset_id];
        return m ? m.filename : (a.display_name || a.asset_id);
      });
      if (listEl) listEl.textContent = fileNames.join(', ');
      if (clearBtn) clearBtn.style.display = '';
      if (stage) stage.classList.add('has-qr');

      // Create one white card per image - carousel of square cards
      assets.forEach(function(asset) {
        var m = manifest[asset.asset_id];
        var displayName = m ? m.filename : (asset.display_name || asset.asset_id);

        var card = document.createElement('div');
        card.className = 'artstart-images-card';
        card.dataset.assetId = asset.asset_id;

        // X button to remove from job
        var removeBtn = document.createElement('button');
        removeBtn.className = 'artstart-images-card-remove';
        removeBtn.textContent = '×';
        removeBtn.title = 'Remove from job';
        removeBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          unlinkImage_(asset.asset_id);
        });
        card.appendChild(removeBtn);

        var img = document.createElement('img');
        img.className = 'artstart-image-item';
        img.src = '../../library/thumbs/' + asset.asset_id + '.webp';
        img.alt = displayName;
        img.onerror = function() {
          this.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"%3E%3Crect fill="%23e2e8f0" width="80" height="80"/%3E%3Ctext x="40" y="45" text-anchor="middle" fill="%2394a3b8" font-size="10"%3ENo preview%3C/text%3E%3C/svg%3E';
        };

        card.appendChild(img);

        card.addEventListener('click', function() {
          openImagePreview_(asset.asset_id);
        });

        scroll.appendChild(card);
      });
    });
  }

  // Track currently previewed asset for unlink
  var currentPreviewAssetId_ = null;

  function openImagePreview_(assetId) {
    var modal = document.getElementById('artstart-image-modal');
    if (!modal) return;

    currentPreviewAssetId_ = assetId;

    var img = document.getElementById('artstart-image-modal-img');
    var title = document.getElementById('artstart-image-modal-title');

    // Use large thumbnail
    img.src = '../../library/thumbs-lg/' + assetId + '.webp';
    title.textContent = assetId;

    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeImagePreview_() {
    var modal = document.getElementById('artstart-image-modal');
    if (!modal) return;

    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function initImageModal_() {
    var modal = document.getElementById('artstart-image-modal');
    if (!modal) return;

    // Close button and backdrop
    modal.addEventListener('click', function(e) {
      if (e.target.getAttribute('data-modal-close') === '1' ||
          e.target.closest('[data-modal-close="1"]')) {
        closeImagePreview_();
      }
    });

    // ESC key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && modal.style.display !== 'none') {
        closeImagePreview_();
      }
    });

    // "+ Add More" button
    var addMoreBtn = document.getElementById('artstart-image-add-more');
    if (addMoreBtn) {
      addMoreBtn.addEventListener('click', function() {
        closeImagePreview_();
        var jobId = getJobIdFromQuery();
        if (!jobId) return;
        var libraryUrl = '../../library/?addToJob=ARTSTART:' + encodeURIComponent(jobId);
        window.open(libraryUrl, 'libraryPicker', 'width=1200,height=800');
      });
    }

    // "Unlink" button
    var unlinkBtn = document.getElementById('artstart-image-unlink');
    if (unlinkBtn) {
      unlinkBtn.addEventListener('click', function() {
        if (!currentPreviewAssetId_) return;
        unlinkImage_(currentPreviewAssetId_);
      });
    }
  }

  function unlinkImage_(assetId) {
    var jobId = getJobIdFromQuery();
    if (!jobId || !assetId) return;

    var callbackName = '__artstartUnlinkCallback_' + Date.now();

    window[callbackName] = function(response) {
      try {
        if (response && response.ok) {
          // Close modal and refresh images
          closeImagePreview_();
          loadLinkedImages_();
        } else {
          console.error('[ArtStart] Failed to unlink:', response);
          alert('Failed to unlink image: ' + (response && response.error ? response.error : 'Unknown error'));
        }
      } catch (e) {
        console.error('[ArtStart] Error unlinking image:', e);
      }
      delete window[callbackName];
    };

    var url = new URL(LIBRARY_API_BASE);
    url.searchParams.set('action', 'unlinkAssetsFromJob');
    url.searchParams.set('job_id', 'ARTSTART:' + jobId);
    url.searchParams.set('asset_ids', assetId);
    url.searchParams.set('callback', callbackName);
    url.searchParams.set('_', Date.now());

    var script = document.createElement('script');
    script.src = url.toString();
    script.onerror = function() {
      delete window[callbackName];
      alert('Network error unlinking image');
    };
    document.head.appendChild(script);
  }

  function initAddFromLibraryBtn_() {
    var btn = document.getElementById('artstart-images-add-btn');
    if (!btn) return;

    btn.addEventListener('click', function() {
      var jobId = getJobIdFromQuery();
      if (!jobId) return;

      // Open Library in popup with addToJob param
      var libraryUrl = '../../library/?addToJob=ARTSTART:' + encodeURIComponent(jobId);
      window.open(libraryUrl, 'libraryPicker', 'width=1200,height=800');
    });
  }

  function initClearBtn_() {
    var btn = document.getElementById('artstart-images-clear');
    if (!btn) return;

    btn.addEventListener('click', function() {
      if (!linkedImages_ || linkedImages_.length === 0) return;
      clearAllImages_();
    });
  }

  function clearAllImages_() {
    var jobId = getJobIdFromQuery();
    if (!jobId || !linkedImages_ || linkedImages_.length === 0) return;

    var assetIds = linkedImages_.map(function(a) { return a.asset_id; });
    var callbackName = '__artstartClearCallback_' + Date.now();

    window[callbackName] = function(response) {
      try {
        if (response && response.success) {
          loadLinkedImages_();
        } else {
          console.error('[ArtStart] Failed to clear images:', response);
          alert('Failed to clear images');
        }
      } catch (e) {
        console.error('[ArtStart] Error clearing images:', e);
      }
      delete window[callbackName];
    };

    var url = new URL(LIBRARY_API_BASE);
    url.searchParams.set('action', 'unlinkAssetsFromJob');
    url.searchParams.set('job_id', 'ARTSTART:' + jobId);
    url.searchParams.set('asset_ids', JSON.stringify(assetIds));
    url.searchParams.set('callback', callbackName);
    url.searchParams.set('_', Date.now());

    var script = document.createElement('script');
    script.src = url.toString();
    script.onerror = function() {
      delete window[callbackName];
      alert('Network error clearing images');
    };
    document.head.appendChild(script);
  }

  // Expose refresh function for popup callback
  window.refreshLinkedImages = function() {
    loadLinkedImages_();
  };

  // -----------------------------
  // Collaborator Chips UI
  // -----------------------------

  function getEmailHandle_(email) {
    if (!email) return '';
    var atIdx = email.indexOf('@');
    return atIdx > 0 ? email.substring(0, atIdx) : email;
  }

  function escapeHtml_(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr_(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;');
  }

  function renderCollaboratorChips_(job) {
    var host = document.getElementById('collaborator-chips');
    if (!host) return;

    // Normalize collaborators (allow array or comma-string)
    var c = job && job.collaborators;
    var collabList = [];
    if (Array.isArray(c)) {
      collabList = c.map(function(e) { return String(e || '').trim(); }).filter(Boolean);
    } else if (typeof c === 'string' && c.trim()) {
      collabList = c.split(',').map(function(e) { return String(e || '').trim(); }).filter(Boolean);
    }

    var html = '';

    // Render each collaborator as a chip
    for (var i = 0; i < collabList.length; i++) {
      var email = collabList[i];
      var handle = getEmailHandle_(email);
      html +=
        '<button type="button" class="artstart-collaborator-chip" data-email="' + escapeAttr_(email) + '">' +
          escapeHtml_(handle) +
        '</button>';
    }

    // Add "+ Add" chip
    html += '<button type="button" class="artstart-collaborator-chip chip-add">+ Add</button>';

    host.innerHTML = html;

    // Wire click handlers (delegated)
    // Use window.__ARTSTART_CURRENT_JOB__ instead of closure-captured job
    // so that refreshes don't cause stale data (the listener is only wired once)
    if (!host.dataset.wired) {
      host.dataset.wired = '1';
      host.addEventListener('click', function(e) {
        var el = e.target;
        while (el && el !== host && !el.classList.contains('artstart-collaborator-chip')) {
          el = el.parentNode;
        }
        if (!el || el === host) return;

        var currentJob = window.__ARTSTART_CURRENT_JOB__;
        if (el.classList.contains('chip-add')) {
          showAddCollaboratorDialog_(currentJob);
        } else {
          var email = el.getAttribute('data-email') || '';
          if (email) {
            showResendConfirmDialog_(currentJob, email);
          }
        }
      });
    }
  }

  function showResendConfirmDialog_(job, email) {
    var handle = getEmailHandle_(email);

    var overlay = document.createElement('div');
    overlay.className = 'artstart-collab-dialog';
    overlay.innerHTML =
      '<div class="artstart-collab-panel">' +
        '<h3>Resend AdBuilder email?</h3>' +
        '<p>Send the AdBuilder email to <strong>' + escapeHtml_(handle) + '</strong>?</p>' +
        '<div class="artstart-collab-actions">' +
          '<button type="button" class="artstart-collab-cancel">Cancel</button>' +
          '<button type="button" class="artstart-collab-send">Send</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    var cancelBtn = overlay.querySelector('.artstart-collab-cancel');
    var sendBtn = overlay.querySelector('.artstart-collab-send');

    function close() {
      overlay.remove();
    }

    cancelBtn.addEventListener('click', close);
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) close();
    });

    sendBtn.addEventListener('click', function() {
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending...';

      var jobId = job && (job.jobId || job.ascendJobId);
      if (!jobId) {
        sendBtn.textContent = 'Failed';
        setTimeout(close, 1500);
        return;
      }

      artstartResendInvite_(jobId, email)
        .then(function() {
          sendBtn.textContent = 'Sent!';
          setTimeout(close, 800);
        })
        .catch(function(err) {
          sendBtn.textContent = 'Failed';
          console.error('Resend failed:', err);
          setTimeout(close, 1500);
        });
    });
  }

  function showAddCollaboratorDialog_(job) {
    var overlay = document.createElement('div');
    overlay.className = 'artstart-collab-dialog';
    overlay.innerHTML =
      '<div class="artstart-collab-panel">' +
        '<h3>Add collaborator</h3>' +
        '<input type="email" placeholder="email@example.com" autocomplete="email" />' +
        '<div class="artstart-collab-actions">' +
          '<button type="button" class="artstart-collab-cancel">Cancel</button>' +
          '<button type="button" class="artstart-collab-send">Add</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    var input = overlay.querySelector('input');
    var cancelBtn = overlay.querySelector('.artstart-collab-cancel');
    var addBtn = overlay.querySelector('.artstart-collab-send');

    function close() {
      overlay.remove();
    }

    cancelBtn.addEventListener('click', close);
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) close();
    });

    input.focus();

    function doAdd() {
      var email = String(input.value || '').trim();
      if (!email || email.indexOf('@') < 1) {
        input.focus();
        return;
      }

      addBtn.disabled = true;
      addBtn.textContent = 'Adding...';

      // Get current collaborators
      var currentCollabs = [];
      var c = job && job.collaborators;
      if (Array.isArray(c)) {
        currentCollabs = c.map(function(e) { return String(e || '').trim(); }).filter(Boolean);
      } else if (typeof c === 'string' && c.trim()) {
        currentCollabs = c.split(',').map(function(e) { return String(e || '').trim(); }).filter(Boolean);
      }

      // Check if already exists
      var emailLower = email.toLowerCase();
      var exists = currentCollabs.some(function(e) { return e.toLowerCase() === emailLower; });
      if (exists) {
        addBtn.textContent = 'Already added';
        setTimeout(close, 1000);
        return;
      }

      currentCollabs.push(email);
      var newCollabStr = currentCollabs.join(', ');

      var jobId = job && (job.jobId || job.ascendJobId);
      if (!jobId) {
        addBtn.textContent = 'Failed';
        setTimeout(close, 1500);
        return;
      }

      artstartUpdateJobMeta_(jobId, { collaborators: newCollabStr })
        .then(function() {
          // Update local job object
          job.collaborators = currentCollabs;
          addBtn.textContent = 'Added!';
          setTimeout(function() {
            close();
            // Re-render chips
            renderCollaboratorChips_(job);
          }, 600);
        })
        .catch(function(err) {
          addBtn.textContent = 'Failed';
          console.error('Add collaborator failed:', err);
          setTimeout(close, 1500);
        });
    }

    addBtn.addEventListener('click', doAdd);
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        doAdd();
      }
    });
  }

  // API client functions for collaborators
  function artstartUpdateJobMeta_(jobId, patch) {
    return fetch(ARTSTART_API_BASE + '?action=updateJobMeta', {
      method: 'POST',
      body: JSON.stringify({ jobId: jobId, patch: patch })
    })
    .then(function(res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function(data) {
      if (!data.ok) throw new Error(data.error || 'Unknown error');
      return data;
    });
  }

  function artstartResendInvite_(jobId, email) {
    return fetch(ARTSTART_API_BASE + '?action=resendArtStartInvite', {
      method: 'POST',
      body: JSON.stringify({ jobId: jobId, email: email })
    })
    .then(function(res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function(data) {
      if (!data.ok) throw new Error(data.error || 'Unknown error');
      return data;
    });
  }

  var getJobIdFromQuery = window.getJobIdFromQuery;

  function init() {
    setUserLabel();
    initQrUi_();
    initCanvasDragPan_();
    initAssetsToggle_();
    initImageModal_();
    initAddFromLibraryBtn_();
    initClearBtn_();

    // Cache language UI
    langSelect = document.getElementById('working-language');
    langDot = document.getElementById('working-language-square');

    // Build the custom picker UI (colored squares) and hide the native select.
    ensureLangPickerBuilt_();

    // Ensure the dropdown options get their per-language square indicators
    cacheLangOptionLabelsOnce_();
    paintLangOptionSquares_();

    // Sync picker button label + square immediately
    updateLangPickerUI_();

    // Legacy square is no longer the action control; we use a dedicated red button.
    if (langDot) {
      langDot.classList.add('is-hidden');
    }

    // Create the red, unlabeled re-translate square button inline next to the language square
    // Order: [square] [red] [select]
    if (langSelect && !langRetransBtn) {
      langRetransBtn = document.createElement('button');
      langRetransBtn.type = 'button';
      langRetransBtn.className = 'artstart-retranslate-btn is-hidden';
      langRetransBtn.setAttribute('aria-label', 'Re-translate from English');
      langRetransBtn.setAttribute('title', 'Re-translate from English');

      try {
        if (langDot && langDot.parentNode) {
          if (langDot.nextSibling) {
            langDot.parentNode.insertBefore(langRetransBtn, langDot.nextSibling);
          } else {
            langDot.parentNode.appendChild(langRetransBtn);
          }
        } else {
          langSelect.parentNode.insertBefore(langRetransBtn, langSelect);
        }
      } catch (e) {}

      // Must be mousedown so it runs BEFORE the focused field blurs (blur triggers autosave).
      _artstartBindTranslationActionMouseDown_(langRetransBtn);

      langRetransBtn.addEventListener('click', function (ev) {
        try { ev.preventDefault(); } catch (_e) {}
        try { ev.stopPropagation(); } catch (_e2) {}

        if (activeLanguage === baseLanguage) {
          __ARTSTART_TRANSLATION_ACTION__ = false;
          return;
        }

        var entry = translationsDb && translationsDb[activeLanguage];
        var humanEdited = !!(entry && entry.human === true);
        if (!humanEdited) {
          __ARTSTART_TRANSLATION_ACTION__ = false;
          return;
        }

        // Run the reset; retranslateLanguage_ will clear the flag on completion.
        retranslateLanguage_(activeLanguage);
      });
    }

if (langSelect) {
  // Must be mousedown so it runs BEFORE the focused field blurs (blur triggers autosave).
  _artstartBindTranslationActionMouseDown_(langSelect);

  // Safety: if user opens the picker but does not change languages, clear suppression on blur.
  langSelect.addEventListener('blur', function () {
    if (__ARTSTART_TRANSLATION_ACTION__ === true) __ARTSTART_TRANSLATION_ACTION__ = false;
  });

  langSelect.addEventListener('change', function () {
    console.log('[LangChange] Handler started, current editor HTML:', window.__ARTSTART_GET_EDITOR_HTML__ ? window.__ARTSTART_GET_EDITOR_HTML__().substring(0, 100) : '(no fn)');
    var jobIdNow = getJobIdFromQuery();
    var next = String(langSelect.value || '').trim().toUpperCase();
    console.log('[LangChange] Switching from', activeLanguage, 'to', next);
    if (!jobIdNow || !next) { __ARTSTART_TRANSLATION_ACTION__ = false; return; }

    // If user selected the current language, do nothing.
    var prevLangSafe = String(activeLanguage || '').trim().toUpperCase() || baseLanguage;
    if (prevLangSafe === next) { __ARTSTART_TRANSLATION_ACTION__ = false; return; }

    // Suppress blur/unload autosaves during the switch (blur fires when clicking the picker).
    __ARTSTART_TRANSLATION_ACTION__ = true;

    var leavingBase = (prevLangSafe === baseLanguage) && (next !== baseLanguage);

    // Determine whether EN has any translatable text.
// IMPORTANT: non-EN→non-EN switches must NOT assume "no EN text" (that allows blank cached entries to win).
    var baseHasText = false;

    // Default: use cached EN snapshot (written during EN hydration)
    try { baseHasText = baseHasTextForJob_(jobIdNow); } catch (_eBHC) { baseHasText = false; }

    // If we are currently in EN and leaving it, compute live from the editor and refresh the cache
    if (leavingBase) {
      try {
        var liveBaseFields = _readWorkingFields_();

        // Check editor HTML for content
        var editorHtml = '';
        try { editorHtml = window.__ARTSTART_GET_EDITOR_HTML__ ? window.__ARTSTART_GET_EDITOR_HTML__() : ''; } catch (_eH) {}

        baseHasText = !!(
          String(liveBaseFields.workingHeadline || '').trim() ||
          String(liveBaseFields.workingSubhead  || '').trim() ||
          String(liveBaseFields.workingCta      || '').trim() ||
          String(liveBaseFields.workingBullets  || '').trim() ||
          (editorHtml && editorHtml.length > 12)
        );

        // Prepare HTML template for translation (preserves formatting)
        // This extracts text segments and stores the HTML structure
        if (editorHtml && typeof window.__ARTSTART_PREPARE_TRANSLATION__ === 'function') {
          try {
            console.log('[LeavingBase] Preparing template for', jobIdNow, '->', next);
            console.log('[LeavingBase] Editor HTML:', editorHtml);
            var templateResult = window.__ARTSTART_PREPARE_TRANSLATION__(editorHtml, jobIdNow, next);
            console.log('[LeavingBase] Template prepared:', templateResult);
          } catch (_ePT) {
            console.error('[LeavingBase] Template preparation failed:', _ePT);
          }
        }

        // Store the editor HTML for translation
        liveBaseFields.workingEditorHtml = editorHtml;
        try { saveBaseText_(jobIdNow, liveBaseFields); } catch (_eBHS) {}
      } catch (_eBH) { baseHasText = baseHasTextForJob_(jobIdNow); }
    }

    // COMMIT the language we are leaving (prevents EN fetchJob() refresh from overwriting unsaved edits)
    try {
      var prevLang = prevLangSafe;
      if (prevLang && prevLang !== baseLanguage) {
        var snap = _readWorkingFields_();
        // Also capture editor HTML
        try { snap.workingEditorHtml = window.__ARTSTART_GET_EDITOR_HTML__ ? window.__ARTSTART_GET_EDITOR_HTML__() : ''; } catch (_eSnap) {}

        // If this language is still "machine" and the user hasn't changed anything,
        // do NOT flip it to human or write a draft (prevents false "human edited" persistence).
        var stPrev = '';
        try { stPrev = loadLangState_(jobIdNow, prevLang); } catch (_eSt) { stPrev = ''; }

        var existing = (translationsDb && translationsDb[prevLang] && translationsDb[prevLang].fields) ? translationsDb[prevLang].fields : null;

        var wasHuman = !!(translationsDb && translationsDb[prevLang] && translationsDb[prevLang].human === true);

        // Default: assume unchanged unless we can prove a change against an existing record.
        // This prevents "just switching languages" from promoting machine translations to human.
        var changed = false;
        if (existing) {
          changed = !(
            String(existing.workingHeadline || '') === String(snap.workingHeadline || '') &&
            String(existing.workingSubhead  || '') === String(snap.workingSubhead  || '') &&
            String(existing.workingCta      || '') === String(snap.workingCta      || '') &&
            String(existing.workingBullets  || '') === String(snap.workingBullets  || '') &&
            String(existing.workingEditorHtml || '') === String(snap.workingEditorHtml || '')
          );
        }

        // Only commit as human if it was already human, or we have a real diff against an existing record.
        // IMPORTANT: Skip if a translation action (reset/retranslate) is in progress - the async callback
        // will handle state correctly. Without this check, switching languages during a reset
        // would incorrectly save the translation as human before the reset's .then() runs.
        if (!__ARTSTART_TRANSLATION_ACTION__ && (wasHuman || stPrev === 'human' || changed)) {
          translationsDb = translationsDb || {};
          translationsDb[prevLang] = translationsDb[prevLang] || {};
          translationsDb[prevLang].human = true;
          translationsDb[prevLang].at = (new Date()).toISOString();
          translationsDb[prevLang].fields = {
            workingHeadline: String(snap.workingHeadline || ''),
            workingSubhead:  String(snap.workingSubhead || ''),
            workingCta:      String(snap.workingCta || ''),
            workingBullets:  String(snap.workingBullets || ''),
            workingEditorHtml: String(snap.workingEditorHtml || '')
          };

          try { saveLangState_(jobIdNow, prevLang, 'human'); } catch (_e0) {}
          try { saveLangDraft_(jobIdNow, prevLang, translationsDb[prevLang].fields); } catch (_e1) {}

          // Also kick an immediate save for the language we are leaving (best effort).
          try { saveDraft(jobIdNow, prevLang); } catch (_e2) {}
        }
      }
    } catch (_e3) {}

    // If we are leaving EN → non-EN, force-save EN FIRST so the translator never sees stale/blank base text.
    var commitBaseP = Promise.resolve();
    if (leavingBase) {
      try { commitBaseP = saveDraft(jobIdNow, baseLanguage) || Promise.resolve(); } catch (_eB) { commitBaseP = Promise.resolve(); }
    }

    commitBaseP.then(function () {
      activeLanguage = next;
      saveActiveLanguage_(jobIdNow, activeLanguage);

      console.log('[LangSwitch] Switched to:', activeLanguage, 'baseLanguage:', baseLanguage);

      // Base language: reload canonical job fields from sheet
      if (activeLanguage === baseLanguage) {
        console.log('[LangSwitch] Switching to base language, calling fetchJob');
        __ARTSTART_TRANSLATION_ACTION__ = false;
        fetchJob(jobIdNow);
        return;
      }

      // If this language is HUMAN, show the human draft/cache and do NOT retranslate.
      var stNext = '';
      try { stNext = loadLangState_(jobIdNow, activeLanguage); } catch (_eStN) { stNext = ''; }

      // Existing translation in cache?
      var entry = translationsDb && translationsDb[activeLanguage];
      var isHuman = (stNext === 'human') || !!(entry && entry.human === true);

      if (isHuman) {
        // Prefer local per-language draft (survives refreshes; prevents "blank flash")
        try {
          var local = loadLangDraft_(jobIdNow, activeLanguage);
          if (local && local.fields) {
            applyTranslatedFields_(local.fields);
            updateLangDot_();
            __ARTSTART_TRANSLATION_ACTION__ = false;
            return;
          }
        } catch (_eLocal) {}

        if (entry && entry.fields) {
          applyTranslatedFields_(entry.fields);
          updateLangDot_();
          __ARTSTART_TRANSLATION_ACTION__ = false;
          return;
        }

        // Last resort: no human payload found, do nothing destructive.
        __ARTSTART_TRANSLATION_ACTION__ = false;
        return;
      }

      // MACHINE-LINKED: always refresh on every language change (deterministic + idempotent).
      retranslateLanguage_(activeLanguage);
      return;
    });
  });
}
    // Prime the Dave status card before we know anything else.
    setDaveStatusHeader('Dave (courier)');
    setDaveStatusBody('Waiting for job…');

    var jobId = getJobIdFromQuery();
    currentJobId = jobId || '';
    if (!jobId) {
      setError('We couldn’t find that job (missing jobId).');
      return;
    }

    fetchJob(jobId);

    // Refit text if layout changes (responsive, digital scrollbox, etc.)
    window.addEventListener('resize', function () {
      autoscaleCanvasBands();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();