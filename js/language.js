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
    var buttons = document.querySelectorAll("[data-set-lang]");
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-set-lang") === lang;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    document.dispatchEvent(new CustomEvent("bjm:lang", { detail: { lang: lang } }));
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-set-lang]");
    if (!button) return;
    apply(button.getAttribute("data-set-lang"), true);
  });

  apply(currentLang(), false);
  window.BJM_LANG = { current: currentLang, apply: apply };
})();
