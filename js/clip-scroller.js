(function () {
  var archive = document.getElementById("clip-archive");
  var scroller = archive ? archive.querySelector(".clip-scroller") : null;
  var track = scroller ? scroller.querySelector(".clip-track") : null;
  var dialog = document.getElementById("clip-dialog");
  var dialogImg = document.getElementById("clip-dialog-img");
  var dialogCap = document.getElementById("clip-dialog-cap");
  var pdfWrap = document.getElementById("clip-dialog-pdf");
  var pdfLink = document.getElementById("clip-dialog-link");
  if (!scroller || !track || !dialog || !dialogImg || !dialogCap) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var touching = false;

  function muteClone(node) {
    node.setAttribute("aria-hidden", "true");
    var focusable = node.querySelectorAll("button, a");
    for (var i = 0; i < focusable.length; i++) focusable[i].tabIndex = -1;
  }

  if (!reduce) {
    var originals = Array.prototype.slice.call(track.children);
    originals.forEach(function (node) {
      var copy = node.cloneNode(true);
      muteClone(copy);
      track.appendChild(copy);
    });
    scroller.classList.add("is-animated");
    if (archive) archive.classList.add("is-looping");
  }

  function pausedByFocus() {
    return scroller.contains(document.activeElement);
  }

  function maybeResume() {
    if (dialog.open || touching || pausedByFocus()) return;
    if (scroller.matches(":hover") && window.matchMedia("(hover: hover)").matches) return;
    scroller.classList.remove("is-paused");
  }

  function pause() {
    scroller.classList.add("is-paused");
  }

  scroller.addEventListener("pointerenter", function (e) {
    if (e.pointerType === "mouse") pause();
  });
  scroller.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "mouse") maybeResume();
  });
  scroller.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    touching = true;
    pause();
  });
  scroller.addEventListener("pointerup", function (e) {
    if (e.pointerType === "mouse") return;
    touching = false;
    window.setTimeout(maybeResume, 350);
  });
  scroller.addEventListener("pointercancel", function () {
    touching = false;
    maybeResume();
  });
  scroller.addEventListener("focusin", pause);
  scroller.addEventListener("focusout", function () {
    window.setTimeout(maybeResume, 0);
  });

  function openClip(btn) {
    var figure = btn.closest("figure");
    var img = btn.querySelector("img");
    var cap = figure ? figure.querySelector("figcaption") : null;
    if (!img) return;
    dialogImg.classList.remove("is-wide");
    dialogImg.src = img.currentSrc || img.src;
    dialogImg.alt = img.alt || "";
    var w = img.naturalWidth || parseInt(img.getAttribute("width"), 10) || 0;
    var h = img.naturalHeight || parseInt(img.getAttribute("height"), 10) || 0;
    if (w && h && w / h > 2) dialogImg.classList.add("is-wide");
    if (cap) {
      var clone = cap.cloneNode(true);
      var drop = clone.querySelectorAll(".history-zoom, .clip-pdf");
      for (var i = 0; i < drop.length; i++) drop[i].remove();
      dialogCap.innerHTML = clone.innerHTML;
    } else {
      dialogCap.textContent = "";
    }
    var pdf = btn.getAttribute("data-pdf");
    if (pdf && pdfWrap && pdfLink) {
      pdfLink.href = pdf;
      pdfWrap.hidden = false;
    } else if (pdfWrap) {
      pdfWrap.hidden = true;
    }
    pause();
    if (!dialog.open) dialog.showModal();
    var closeBtn = dialog.querySelector(".clip-dialog-close");
    if (closeBtn) closeBtn.focus();
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".clip-open");
    if (!btn) return;
    e.preventDefault();
    openClip(btn);
  });

  dialog.addEventListener("click", function (e) {
    if (e.target === dialog || e.target.closest("[data-close], .clip-dialog-close")) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", function () {
    touching = false;
    maybeResume();
  });
})();
