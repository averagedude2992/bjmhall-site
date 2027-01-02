(function () {
  var root = document.documentElement;

  function preferredLang() {
    var lang = "en";
    try {
      var q = new URLSearchParams(location.search).get("lang");
      var saved = null;
      try { saved = localStorage.getItem("bjm-lang"); } catch (e) {}
      if (q === "pt" || q === "en") lang = q;
      else if (saved === "pt" || saved === "en") lang = saved;
      else if (String(navigator.language || "").toLowerCase().indexOf("pt") === 0) lang = "pt";
    } catch (e) {}
    return lang;
  }

  function currentLang() {
    return root.classList.contains("lang-pt") ? "pt" : "en";
  }

  // The toggle styles live in css/style.css. If that file is missing or still
  // the old cached copy, the track has no pill shape and one-language mode
  // would hide nothing useful while leaving an unstyled button on the page.
  function toggleStylesReady() {
    var track = document.querySelector(".lang-switch-track");
    if (!track || !window.getComputedStyle) return false;
    var style = window.getComputedStyle(track);
    return style.display === "block" && parseFloat(style.width) >= 40 && parseFloat(style.borderTopLeftRadius) >= 10;
  }

  function setSwitchHidden(hidden) {
    var switches = document.querySelectorAll(".lang-switch");
    for (var i = 0; i < switches.length; i++) {
      switches[i].hidden = hidden;
      switches[i].style.display = hidden ? "none" : "";
    }
  }

  function showBothLanguages() {
    root.classList.remove("lang-en", "lang-pt");
    setSwitchHidden(true);
  }

  function apply(lang, persist) {
    if (lang !== "pt" && lang !== "en") return;
    if (!toggleStylesReady()) {
      showBothLanguages();
      return;
    }
    setSwitchHidden(false);
    root.classList.remove("lang-en", "lang-pt");
    root.classList.add("lang-" + lang);
    root.lang = lang;
    if (persist) {
      try { localStorage.setItem("bjm-lang", lang); } catch (e) {}
      try {
        var url = new URL(window.location.href);
        url.searchParams.set("lang", lang);
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch (e) {}
    }
    var switches = document.querySelectorAll(".lang-switch");
    for (var i = 0; i < switches.length; i++) {
      switches[i].setAttribute("aria-checked", lang === "pt" ? "true" : "false");
    }
    document.dispatchEvent(new CustomEvent("bjm:lang", { detail: { lang: lang } }));
  }

  function start() {
    if (toggleStylesReady()) {
      apply(root.classList.contains("lang-pt") || root.classList.contains("lang-en") ? currentLang() : preferredLang(), false);
      return;
    }
    showBothLanguages();
    var links = document.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("load", function () {
        if (toggleStylesReady()) apply(preferredLang(), false);
      });
    }
  }

  document.addEventListener("click", function (event) {
    var control = event.target.closest(".lang-switch");
    if (!control || control.hidden) return;
    apply(currentLang() === "pt" ? "en" : "pt", true);
  });

  start();
  window.BJM_LANG = { current: currentLang, apply: apply };
})();
