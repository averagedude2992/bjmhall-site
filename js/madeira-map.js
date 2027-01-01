(function () {
  var root = document.getElementById("madeiran-roots");
  if (!root) return;

  var popup = document.getElementById("madeira-popup");
  var closeBtn = document.getElementById("madeira-popup-close");
  var flagImg = document.getElementById("madeira-popup-flag");
  var nameEl = document.getElementById("madeira-popup-name");
  var noteEn = document.getElementById("madeira-popup-note-en");
  var notePt = document.getElementById("madeira-popup-note-pt");
  if (!popup || !closeBtn || !flagImg || !nameEl || !noteEn || !notePt) return;

  var munis = {
    calheta: { name: "Calheta", flag: "images/madeira/calheta.png" },
    "camara-de-lobos": { name: "Câmara de Lobos", flag: "images/madeira/camara-de-lobos.png" },
    funchal: { name: "Funchal", flag: "images/madeira/funchal.svg" },
    machico: { name: "Machico", flag: "images/madeira/machico.png" },
    "ponta-do-sol": { name: "Ponta do Sol", flag: "images/madeira/ponta-do-sol.png" },
    "porto-moniz": { name: "Porto Moniz", flag: "images/madeira/porto-moniz.png" },
    "porto-santo": { name: "Porto Santo", flag: "images/madeira/porto-santo.png" },
    "ribeira-brava": { name: "Ribeira Brava", flag: "images/madeira/ribeira-brava.png" },
    "santa-cruz": { name: "Santa Cruz", flag: "images/madeira/santa-cruz.png" },
    santana: { name: "Santana", flag: "images/madeira/santana.png" },
    "sao-vicente": { name: "São Vicente", flag: "images/madeira/sao-vicente.png" }
  };

  var markers = {
    monte: {
      muni: "funchal",
      en: "Home of Nossa Senhora do Monte, celebrated at our hall.",
      pt: "Terra de Nossa Senhora do Monte, celebrada no nosso salão."
    },
    "ponta-delgada": {
      muni: "sao-vicente",
      en: "Home of Senhor Bom Jesus, celebrated at our hall.",
      pt: "Terra do Senhor Bom Jesus, celebrado no nosso salão."
    },
    loreto: {
      muni: "calheta",
      en: "Home of Nossa Senhora do Loreto, celebrated at our hall.",
      pt: "Terra de Nossa Senhora do Loreto, celebrada no nosso salão."
    }
  };

  var lastFocus = null;

  function clearActive() {
    var active = root.querySelectorAll(".is-active");
    for (var i = 0; i < active.length; i++) active[i].classList.remove("is-active");
  }

  function openPopup(muniId, markerId, trigger) {
    var muni = munis[muniId];
    if (!muni) return;
    lastFocus = trigger || document.activeElement;
    flagImg.src = muni.flag;
    flagImg.alt = "Flag of " + muni.name + ", Madeira";
    nameEl.textContent = muni.name;
    var marker = markerId ? markers[markerId] : null;
    if (marker) {
      noteEn.hidden = false;
      notePt.hidden = false;
      noteEn.textContent = marker.en;
      notePt.textContent = marker.pt;
    } else {
      noteEn.hidden = true;
      notePt.hidden = true;
      noteEn.textContent = "";
      notePt.textContent = "";
    }
    clearActive();
    var nodes = root.querySelectorAll('[data-muni="' + muniId + '"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.add("is-active");
    if (markerId) {
      var star = root.querySelector('[data-marker="' + markerId + '"]');
      if (star) star.classList.add("is-active");
    }
    popup.hidden = false;
    closeBtn.focus();
  }

  function closePopup() {
    popup.hidden = true;
    clearActive();
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function onActivate(event) {
    var target = event.target.closest("[data-muni], [data-marker]");
    if (!target || !root.contains(target)) return;
    if (target.closest("#madeira-popup")) return;
    var markerId = target.getAttribute("data-marker");
    var muniId = target.getAttribute("data-muni");
    if (markerId && markers[markerId]) muniId = markers[markerId].muni;
    if (!muniId) return;
    event.preventDefault();
    openPopup(muniId, markerId, target);
  }

  root.addEventListener("click", onActivate);
  root.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    var target = event.target.closest("[data-muni], [data-marker]");
    if (!target || !root.contains(target)) return;
    event.preventDefault();
    onActivate(event);
  });

  closeBtn.addEventListener("click", closePopup);
  popup.addEventListener("click", function (event) {
    if (event.target === popup) closePopup();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !popup.hidden) closePopup();
  });
})();
