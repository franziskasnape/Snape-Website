/* Cookie consent banner (Google Consent Mode v2).
   Defaults are set to "denied" in each page's <head> before Tag Manager loads;
   this script shows the banner and records the visitor's choice. */
(function () {
  "use strict";
  var KEY = "snape-consent";
  var lang = document.documentElement.getAttribute("lang") === "de" ? "de" : "en";
  // translations is a top-level const (not a window property), so reference it directly.
  var t = (typeof translations !== "undefined" && translations[lang]) || {};
  function gtag() { window.dataLayer = window.dataLayer || []; window.dataLayer.push(arguments); }
  function setStored(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function getStored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  function update(granted) {
    var v = granted ? "granted" : "denied";
    gtag("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    window.dataLayer.push({ event: "consent_update" });
  }

  function build() {
    var bar = document.createElement("div");
    bar.className = "consent-banner";
    bar.setAttribute("role", "dialog");
    bar.setAttribute("aria-label", t["consent.title"] || "Cookies");
    bar.innerHTML =
      '<div class="consent-text"><strong class="consent-title"></strong><p></p></div>' +
      '<div class="consent-actions">' +
      '<button type="button" class="btn consent-decline"></button>' +
      '<button type="button" class="btn btn-solid consent-accept"></button></div>';
    bar.querySelector(".consent-title").textContent = t["consent.title"] || "Cookies";
    var p = bar.querySelector("p");
    p.textContent = (t["consent.text"] || "") + " ";
    var a = document.createElement("a");
    a.href = "privacy.html";
    a.textContent = t["consent.link"] || "Read our privacy policy";
    a.className = "consent-link";
    p.appendChild(a);
    bar.querySelector(".consent-decline").textContent = t["consent.decline"] || "Decline";
    bar.querySelector(".consent-accept").textContent = t["consent.accept"] || "Accept";
    function choose(granted) {
      setStored(granted ? "granted" : "denied");
      update(granted);
      bar.remove();
    }
    bar.querySelector(".consent-accept").addEventListener("click", function () { choose(true); });
    bar.querySelector(".consent-decline").addEventListener("click", function () { choose(false); });
    document.body.appendChild(bar);
  }

  function addFooterLink() {
    var bottom = document.querySelector(".footer-bottom");
    if (!bottom) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "consent-settings";
    b.textContent = t["consent.settings"] || "Cookie settings";
    b.addEventListener("click", function () {
      if (!document.querySelector(".consent-banner")) build();
    });
    bottom.appendChild(b);
  }

  document.addEventListener("DOMContentLoaded", function () {
    addFooterLink();
    if (!getStored()) build();
  });
})();
