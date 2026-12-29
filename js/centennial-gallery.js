(function () {
  var dataEl = document.getElementById("centennial-photo-data");
  var viewer = document.getElementById("photo-viewer");
  if (!dataEl || !viewer) return;

  var photos;
  try {
    photos = JSON.parse(dataEl.textContent);
  } catch (err) {
    return;
  }
  if (!photos || !photos.length) return;

  var img = document.getElementById("photo-viewer-img");
  var countEl = document.getElementById("photo-viewer-count");
  var closeBtn = viewer.querySelector(".photo-viewer-close");
  var prevBtn = viewer.querySelector(".photo-viewer-prev");
  var nextBtn = viewer.querySelector(".photo-viewer-next");
  var index = 0;
  var lastFocus = null;
  var touchX = null;
  var touchY = null;
  var preloadCache = {};

  function photoAt(i) {
    var len = photos.length;
    return photos[(i + len) % len];
  }

  function preload(i) {
    var photo = photoAt(i);
    if (!photo || preloadCache[photo.full]) return;
    var pre = new Image();
    pre.src = photo.full;
    preloadCache[photo.full] = pre;
  }

  function show(i) {
    index = (i + photos.length) % photos.length;
    var photo = photos[index];
    img.src = photo.full;
    img.alt = "Centennial celebration photo " + photo.n + " of " + photos.length +
      ". Foto " + photo.n + " de " + photos.length + " da celebração do centenário.";
    img.width = photo.width;
    img.height = photo.height;
    countEl.textContent = photo.n + " / " + photos.length;
    preload(index - 1);
    preload(index + 1);
  }

  function openViewer(i, opener) {
    lastFocus = opener || document.activeElement;
    show(i);
    viewer.hidden = false;
    document.body.classList.add("photo-viewer-open");
    closeBtn.focus();
  }

  function closeViewer() {
    if (viewer.hidden) return;
    viewer.hidden = true;
    document.body.classList.remove("photo-viewer-open");
    img.removeAttribute("src");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function step(delta) {
    show(index + delta);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".centennial-thumb");
    if (!btn) return;
    var i = parseInt(btn.getAttribute("data-photo-index"), 10);
    if (isNaN(i)) return;
    e.preventDefault();
    openViewer(i, btn);
  });

  closeBtn.addEventListener("click", closeViewer);
  prevBtn.addEventListener("click", function () { step(-1); });
  nextBtn.addEventListener("click", function () { step(1); });

  viewer.addEventListener("click", function (e) {
    if (e.target === viewer) closeViewer();
  });

  document.addEventListener("keydown", function (e) {
    if (viewer.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeViewer();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "Tab") {
      var focusable = [closeBtn, prevBtn, nextBtn];
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  viewer.addEventListener("touchstart", function (e) {
    if (!e.changedTouches || !e.changedTouches[0]) return;
    touchX = e.changedTouches[0].clientX;
    touchY = e.changedTouches[0].clientY;
  }, { passive: true });

  viewer.addEventListener("touchend", function (e) {
    if (touchX === null || !e.changedTouches || !e.changedTouches[0]) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    touchY = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) step(1);
    else step(-1);
  }, { passive: true });
})();
