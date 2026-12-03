/* ============================================================
   Snape Art Conservation — site behaviour
   Language toggle, mobile nav, image reel, contact form
   ============================================================ */

(function () {
  "use strict";

  var STORAGE_KEY = "snape-lang";

  // Each language has its own URL (/ = English, /de/ = German). The page's
  // <html lang> decides the language; the toggle navigates to the other URL.
  function getLang() {
    return document.documentElement.getAttribute("lang") === "de" ? "de" : "en";
  }

  function alternateUrl(lang) {
    var link = document.querySelector('link[rel="alternate"][hreflang="' + lang + '"]');
    if (!link) return null;
    var path = new URL(link.getAttribute("href")).pathname;
    // Live site uses extensionless URLs (/de/about); a plain local file server
    // needs the .html — mirror whichever style the current page uses.
    if (/\.html$/.test(window.location.pathname) && !/\/$/.test(path) && !/\.html$/.test(path)) path += ".html";
    return path;
  }

  // First visit only: send German-language browsers to the German pages.
  function maybeRedirectToBrowserLanguage() {
    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) {}
    if (saved) return;
    var browserLang = (navigator.language || "en").slice(0, 2);
    if (browserLang === "de" && getLang() === "en") {
      var url = alternateUrl("de");
      if (url) { try { localStorage.setItem(STORAGE_KEY, "de"); } catch (e) {} window.location.replace(url + window.location.hash); }
    }
  }

  function applyLanguage(lang) {
    if (!translations[lang]) lang = "en";
    document.documentElement.setAttribute("lang", lang);

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      var value = translations[lang][key];
      if (value !== undefined) el.textContent = value;
    });

    document.querySelectorAll("[data-i18n-content]").forEach(function (el) {
      var value = translations[lang][el.getAttribute("data-i18n-content")];
      if (value !== undefined) el.setAttribute("content", value);
    });

    document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
      var value = translations[lang][el.getAttribute("data-i18n-alt")];
      if (value !== undefined) el.setAttribute("alt", value);
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-placeholder");
      var value = translations[lang][key];
      if (value !== undefined) el.setAttribute("placeholder", value);
    });

    // Images with baked-in "BEFORE"/"AFTER" labels get a separate German
    // version (data-src-de) swapped in for German; the original src is
    // captured on first run so we can swap back to English too.
    document.querySelectorAll("[data-src-de]").forEach(function (el) {
      if (!el.getAttribute("data-src-en")) {
        el.setAttribute("data-src-en", el.getAttribute("src"));
      }
      var deSrc = el.getAttribute("data-src-de");
      var enSrc = el.getAttribute("data-src-en");
      var target = lang === "de" ? deSrc : enSrc;
      if (el.getAttribute("src") !== target) el.setAttribute("src", target);
    });

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === lang);
    });
  }

  function initLangToggle() {
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-lang");
        try { localStorage.setItem(STORAGE_KEY, target); } catch (e) {}
        if (target === getLang()) return;
        var url = alternateUrl(target);
        if (url) window.location.href = url;
      });
    });
  }

  function initMobileNav() {
    var toggle = document.querySelector(".menu-toggle");
    var nav = document.querySelector(".main-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      nav.classList.toggle("open");
      var expanded = nav.classList.contains("open");
      toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("open");
      });
    });
  }

  function initActiveNav() {
    var path = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".main-nav a").forEach(function (link) {
      var href = link.getAttribute("href");
      if (href === path) link.classList.add("active");
    });
  }

  function initReel() {
    var AUTOPLAY_DELAY = 4500;
    var RESUME_DELAY = 7000;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    document.querySelectorAll(".reel").forEach(function (reel) {
      var track = reel.querySelector(".reel-track");
      var prev = reel.querySelector(".reel-prev");
      var next = reel.querySelector(".reel-next");
      if (!track) return;

      var slides = function () {
        return Array.prototype.slice.call(track.querySelectorAll("img"));
      };

      var slideWidth = function () {
        var imgs = slides();
        if (imgs.length > 1) return imgs[1].offsetLeft - imgs[0].offsetLeft;
        return imgs[0] ? imgs[0].getBoundingClientRect().width : 300;
      };

      var currentIndex = function () {
        var w = slideWidth();
        return w ? Math.round(track.scrollLeft / w) : 0;
      };

      var scrollToIndex = function (i) {
        var imgs = slides();
        var count = imgs.length;
        if (!count) return;
        var idx = ((i % count) + count) % count;
        track.scrollTo({ left: imgs[idx].offsetLeft, behavior: "smooth" });
      };

      var advance = function () {
        scrollToIndex(currentIndex() + 1);
      };

      var goBack = function () {
        scrollToIndex(currentIndex() - 1);
      };

      var timer = null;
      var resumeTimer = null;

      var stop = function () {
        if (timer) { clearInterval(timer); timer = null; }
      };

      var start = function () {
        if (reduceMotion || timer) return;
        timer = setInterval(advance, AUTOPLAY_DELAY);
      };

      var pauseThenResume = function () {
        stop();
        if (resumeTimer) clearTimeout(resumeTimer);
        resumeTimer = setTimeout(start, RESUME_DELAY);
      };

      if (prev) prev.addEventListener("click", function () {
        goBack();
        pauseThenResume();
      });
      if (next) next.addEventListener("click", function () {
        advance();
        pauseThenResume();
      });

      reel.addEventListener("mouseenter", stop);
      reel.addEventListener("mouseleave", start);
      reel.addEventListener("touchstart", pauseThenResume, { passive: true });
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) stop(); else start();
      });

      start();
    });
  }

  function initFadeIn() {
    var items = document.querySelectorAll(".fade-in");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    items.forEach(function (el) { observer.observe(el); });
  }

  function initServiceToggles() {
    document.querySelectorAll(".service-toggle").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var expanded = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", expanded ? "false" : "true");
      });
    });
  }

  function initContactForm() {
    var form = document.querySelector("#contact-form");
    if (!form) return;
    // Submits directly via FormSubmit.co (no backend needed, no account setup
    // required by the site owner beyond confirming the destination inbox once).
    // FormSubmit's file-upload support only works with a real, native
    // multipart form submission (fetch/AJAX silently drops attachments), so
    // the form targets a hidden iframe instead of using fetch — this avoids
    // a page reload while still submitting the form the "normal" way.
    var frame = document.querySelector("#formsubmit-frame");
    var MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB, FormSubmit's limit
    var justSubmitted = false;

    form.addEventListener("submit", function (e) {
      var lang = document.documentElement.getAttribute("lang") || "en";
      var status = form.querySelector(".form-status");
      var submitBtn = form.querySelector('button[type="submit"]');
      var fileInput = form.querySelector("#attachment");

      if (status) status.classList.remove("is-error");

      if (fileInput && fileInput.files && fileInput.files[0] && fileInput.files[0].size > MAX_FILE_SIZE) {
        e.preventDefault();
        if (status) {
          status.classList.add("is-error");
          status.textContent = translations[lang]["contact.form.error"];
        }
        return;
      }

      if (status) status.textContent = translations[lang]["contact.form.sending"];
      if (submitBtn) submitBtn.disabled = true;

      // Preferred path: our own endpoint (/api/contact), which emails the studio directly.
      // If it isn't available for any reason, fall back to the original FormSubmit.co
      // submission (native form post into the hidden iframe) so enquiries are never lost.
      e.preventDefault();
      var data = new FormData(form);
      var controller = window.AbortController ? new AbortController() : null;
      var timeout = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
      fetch("/api/contact", { method: "POST", body: data, signal: controller ? controller.signal : undefined })
        .then(function (res) {
          if (timeout) clearTimeout(timeout);
          if (res.ok) { onSuccess(); return; }
          if (res.status === 413) {
            if (status) { status.classList.add("is-error"); status.textContent = translations[lang]["contact.form.error"]; }
            if (submitBtn) submitBtn.disabled = false;
            return;
          }
          nativeFallback();
        })
        .catch(function () {
          if (timeout) clearTimeout(timeout);
          nativeFallback();
        });
    });

    function onSuccess() {
      var lang = document.documentElement.getAttribute("lang") || "en";
      var status = form.querySelector(".form-status");
      var submitBtn = form.querySelector('button[type="submit"]');
      // Tell Google Tag Manager a contact enquiry was sent (used for the Google Ads conversion).
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: "contact_form_submit" });
      if (status) status.textContent = translations[lang]["contact.form.success"];
      if (submitBtn) submitBtn.disabled = false;
      form.reset();
    }

    function nativeFallback() {
      justSubmitted = true;
      form.submit(); // HTMLFormElement.submit() does not fire the submit event again
    }

    if (frame) {
      frame.addEventListener("load", function () {
        if (!justSubmitted) return; // ignore the iframe's initial blank load on page load
        justSubmitted = false;
        onSuccess();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    maybeRedirectToBrowserLanguage();
    applyLanguage(getLang());
    initLangToggle();
    initMobileNav();
    initActiveNav();
    initReel();
    initFadeIn();
    initServiceToggles();
    initContactForm();
  });
})();
