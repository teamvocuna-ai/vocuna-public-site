(function (c, l, a, r, i, t, y) {
  c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
  t = l.createElement(r);
  t.async = 1;
  t.src = "https://www.clarity.ms/tag/" + i;
  y = l.getElementsByTagName(r)[0];
  y.parentNode.insertBefore(t, y);
})(window, document, "clarity", "script", "xjcblrpgkz");

(function () {
  var FIRST_TOUCH_KEY = "vocuna_first_touch_v1";
  var VISITOR_KEY = "vocuna_visitor_id";
  var SIGNUP_HOST = "app.vocuna.com";
  var SIGNUP_PATH = "signup";
  var PARAM_KEYS = [
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
    "gclid", "gbraid", "wbraid", "fbclid", "msclkid", "ttclid", "li_fat_id",
    "ref", "referral", "source"
  ];

  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }

  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) {}
  }

  function makeVisitorId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function getVisitorId() {
    var existing = safeGet(VISITOR_KEY);
    if (existing) return existing;
    var fresh = makeVisitorId();
    safeSet(VISITOR_KEY, fresh);
    return fresh;
  }

  function parseStoredTouch() {
    try {
      var stored = safeGet(FIRST_TOUCH_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (_) {
      return null;
    }
  }

  function getExternalReferrer() {
    if (!document.referrer) return "";
    try {
      var referrerUrl = new URL(document.referrer);
      var host = referrerUrl.hostname.replace(/^www\./, "");
      if (host === "vocuna.com" || host.endsWith(".vocuna.com") || host === "vocuna-mvp.bubbleapps.io") return "";
      return document.referrer;
    } catch (_) {
      return document.referrer;
    }
  }

  function referrerHost(referrer) {
    if (!referrer) return "";
    try { return new URL(referrer).hostname.replace(/^www\./, ""); } catch (_) { return ""; }
  }

  function captureCurrentTouch() {
    var url = new URL(window.location.href);
    var params = {};
    PARAM_KEYS.forEach(function (key) {
      var value = url.searchParams.get(key);
      if (value) params[key] = value;
    });
    var referrer = getExternalReferrer();
    var hasMeaningfulSource = Object.keys(params).length > 0 || Boolean(referrer);
    var source = params.utm_source || params.source || params.ref || params.referral || referrerHost(referrer) || "direct";
    var medium = params.utm_medium || (referrer ? "referral" : "direct");
    params.source = source;
    params.medium = medium;
    params.referrer = referrer;
    params.landing_page = url.href;
    params.landing_path = url.pathname + url.search;
    params.first_seen_at = new Date().toISOString();
    params.visitor_id = getVisitorId();
    params.has_meaningful_source = hasMeaningfulSource;
    return params;
  }

  function getFirstTouch() {
    var current = captureCurrentTouch();
    var stored = parseStoredTouch();
    var shouldUseCurrent = !stored || (!stored.has_meaningful_source && current.has_meaningful_source);
    if (shouldUseCurrent) {
      safeSet(FIRST_TOUCH_KEY, JSON.stringify(current));
      return current;
    }
    if (!stored.visitor_id) stored.visitor_id = current.visitor_id;
    return stored;
  }

  function slugify(value) {
    return String(value || "").trim().toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80);
  }

  function ctaName(link, index) {
    var section = link.closest ? link.closest("section, header, footer") : null;
    var sectionName = section ? (section.id || section.className || "page") : "page";
    var label = link.textContent || link.getAttribute("aria-label") || "signup";
    return slugify(sectionName + "_" + label + "_" + (index + 1)) || "signup_" + (index + 1);
  }

  function isSignupUrl(url) {
    return url.hostname === SIGNUP_HOST && url.pathname.replace(/^\//, "").replace(/\/$/, "") === SIGNUP_PATH;
  }

  function addParam(url, key, value) {
    if (value === undefined || value === null || value === "" || url.searchParams.has(key)) return false;
    url.searchParams.set(key, value);
    return true;
  }

  function enrichLink(link, attribution, index) {
    var url;
    try { url = new URL(link.getAttribute("href"), window.location.href); } catch (_) { return false; }
    if (!isSignupUrl(url)) return false;
    var changed = false;
    ["visitor_id", "source", "medium", "referrer", "landing_page", "landing_path", "first_seen_at"].forEach(function (key) {
      changed = addParam(url, key, attribution[key]) || changed;
    });
    PARAM_KEYS.forEach(function (key) { changed = addParam(url, key, attribution[key]) || changed; });
    changed = addParam(url, "signup_cta", ctaName(link, index || 0)) || changed;
    if (changed) link.href = url.toString();
    return true;
  }

  function signupSelector() {
    return 'a[href*="' + SIGNUP_HOST + '"][href*="' + SIGNUP_PATH + '"]';
  }

  function enrichAll(attribution) {
    Array.prototype.forEach.call(document.querySelectorAll(signupSelector()), function (link, index) {
      enrichLink(link, attribution, index);
    });
  }

  function tagClarity(attribution) {
    if (typeof window.clarity !== "function") return;
    window.clarity("set", "visitor_id", attribution.visitor_id);
    window.clarity("set", "source", attribution.source);
    window.clarity("set", "medium", attribution.medium);
    if (attribution.utm_campaign) window.clarity("set", "campaign", attribution.utm_campaign);
    if (attribution.referrer) window.clarity("set", "referrer", attribution.referrer);
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    var link = target && target.closest ? target.closest(signupSelector()) : null;
    if (!link) return;
    var attribution = getFirstTouch();
    enrichLink(link, attribution, 0);
    if (typeof window.clarity === "function") window.clarity("event", "signup_click");
  }, true);

  document.addEventListener("DOMContentLoaded", function () {
    var attribution = getFirstTouch();
    enrichAll(attribution);
    tagClarity(attribution);
  });

  window.vocunaAttribution = { get: getFirstTouch, refresh: function () { var attribution = getFirstTouch(); enrichAll(attribution); tagClarity(attribution); return attribution; } };
})();
