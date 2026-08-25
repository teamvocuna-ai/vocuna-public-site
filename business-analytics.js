(function () {
  "use strict";

  if (window.__vocunaBusinessAnalyticsLoaded) return;
  window.__vocunaBusinessAnalyticsLoaded = true;

  var APP_HOST = "app.vocuna.com";
  var GA_MEASUREMENT_ID = "G-CQF92XMQTK";
  var gaClientId = "";
  var playedSources = new WeakMap();

  function clean(value, fallback) {
    var result = String(value || fallback || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 100);
    return result || String(fallback || "unknown");
  }

  function sendEvent(name, parameters) {
    if (typeof window.gtag !== "function") return;
    var payload = {};
    Object.keys(parameters || {}).forEach(function (key) {
      var value = parameters[key];
      if (value !== undefined && value !== null && value !== "") payload[key] = value;
    });
    window.gtag("event", name, payload);
  }

  function linkUrl(link) {
    try { return new URL(link.getAttribute("href"), window.location.href); }
    catch (_) { return null; }
  }

  function isValidGaClientId(value) {
    return /^\d+\.\d+$/.test(String(value || "").trim());
  }

  function addGaClientIdToSignupLink(link) {
    if (!gaClientId) return false;
    var url = linkUrl(link);
    if (!url || url.hostname !== APP_HOST || !/^\/signup\/?$/.test(url.pathname)) return false;
    if (url.searchParams.get("ga_client_id") === gaClientId) return false;
    url.searchParams.set("ga_client_id", gaClientId);
    link.href = url.toString();
    return true;
  }

  function decorateSignupLinks() {
    Array.prototype.forEach.call(document.querySelectorAll('a[href*="' + APP_HOST + '"][href*="/signup"]'), function (link) {
      addGaClientIdToSignupLink(link);
    });
  }

  function captureGaClientId() {
    if (typeof window.gtag !== "function") return;
    window.gtag("get", GA_MEASUREMENT_ID, "client_id", function (value) {
      if (!isValidGaClientId(value)) return;
      gaClientId = String(value).trim();
      decorateSignupLinks();
    });
  }

  function linkLocation(link) {
    var region = link.closest && link.closest("section, header, footer, nav, main");
    if (!region) return "page";
    if (region.id) return clean(region.id, "page");
    var usefulClass = Array.prototype.find.call(region.classList || [], function (name) {
      return /hero|nav|pricing|price|cta|footer|contact|support|demo|comparison|trial/.test(name);
    });
    return clean(usefulClass || region.tagName, "page");
  }

  function linkLabel(link) {
    return clean(link.getAttribute("data-analytics-label") || link.textContent || link.getAttribute("aria-label"), "link");
  }

  function planFrom(link, url) {
    var plan = url && url.searchParams.get("plan");
    var card = link.closest && link.closest("[data-plan], .price-card");
    if (!plan && card) plan = card.getAttribute("data-plan") || card.id;
    return plan ? clean(plan, "") : "";
  }

  function contactType(url) {
    var value = (url.pathname || "") + " " + (url.search || "");
    if (/support@/i.test(value)) return "support";
    if (/contact@/i.test(value)) return "general";
    return "email";
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (!link) return;
    addGaClientIdToSignupLink(link);
    var url = linkUrl(link);
    if (!url) return;

    var common = {
      cta_location: linkLocation(link),
      cta_text: linkLabel(link)
    };

    if (url.hostname === APP_HOST && /^\/signup\/?$/.test(url.pathname)) {
      var plan = planFrom(link, url);
      var intent = clean(url.searchParams.get("intent"), "signup");
      if (plan) {
        sendEvent("select_plan", {
          plan_name: plan,
          cta_location: common.cta_location,
          cta_text: common.cta_text
        });
      }
      sendEvent("sign_up_click", {
        signup_intent: intent,
        plan_name: plan,
        cta_location: common.cta_location,
        cta_text: common.cta_text
      });
      return;
    }

    if (url.hostname === APP_HOST && /^\/login\/?$/.test(url.pathname)) {
      sendEvent("login_click", common);
      return;
    }

    if (url.protocol === "mailto:") {
      sendEvent("contact_click", {
        contact_type: contactType(url),
        cta_location: common.cta_location,
        cta_text: common.cta_text
      });
    }
  });

  document.addEventListener("play", function (event) {
    var media = event.target;
    if (!media || !/^(VIDEO|AUDIO)$/.test(media.tagName)) return;
    if (media.autoplay || media.hasAttribute("autoplay")) return;

    var source = media.currentSrc || media.src || "inline_media";
    var seen = playedSources.get(media);
    if (!seen) {
      seen = {};
      playedSources.set(media, seen);
    }
    if (seen[source]) return;
    seen[source] = true;

    var activeLanguage = document.querySelector("#compareLanguageSwitcher .active, #langGrid .active, [data-name].active");
    var activeType = document.querySelector("#compareTabs .active, [data-compare-kind].active");
    var mediaPath = source;
    try { mediaPath = new URL(source, document.baseURI).pathname; } catch (_) {}

    sendEvent("demo_play", {
      demo_name: clean(media.id || media.getAttribute("aria-label"), "product_demo"),
      demo_language: activeLanguage ? clean(activeLanguage.getAttribute("data-name") || activeLanguage.textContent, "") : "",
      demo_type: activeType ? clean(activeType.getAttribute("data-compare-kind") || activeType.getAttribute("data-name") || activeType.textContent, "") : "",
      media_path: String(mediaPath).slice(0, 100)
    });
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", captureGaClientId);
  } else {
    captureGaClientId();
  }

  window.vocunaAnalytics = {
    track: sendEvent,
    getClientId: function () { return gaClientId; },
    version: "1.1.0"
  };
})();
