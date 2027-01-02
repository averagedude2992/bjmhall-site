(function () {
  var root = document.documentElement;

  function currentLang() {
    return root.classList.contains("lang-pt") ? "pt" : "en";
  }

  function apply(lang, persist) {
    if (lang !== "pt" && lang !== "en") return;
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

  document.addEventListener("click", function (event) {
    var control = event.target.closest(".lang-switch");
    if (!control) return;
    apply(currentLang() === "pt" ? "en" : "pt", true);
  });

  apply(currentLang(), false);
  window.BJM_LANG = { current: currentLang, apply: apply };
})();
