(function () {
  var slider = document.getElementById("elder-slider");
  var viewport = document.getElementById("elder-slider-viewport");
  var track = document.getElementById("elder-track");
  var prev = slider ? slider.querySelector(".elder-slider-prev") : null;
  var next = slider ? slider.querySelector(".elder-slider-next") : null;
  if (!slider || !viewport || !track || !prev || !next) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var drag = null;
  var suppressClick = false;

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function shortCaption(text) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    var end = clean.search(/[.!?](\s|$)/);
    var sentence = end === -1 ? clean : clean.slice(0, end + 1);
    if (sentence.length <= 140) return sentence;
    return sentence.slice(0, 137).replace(/\s+\S*$/, "") + "…";
  }

  function addCardHtml() {
    return '<a class="elder-card elder-card-add" href="memories.html#share-memory">' +
      '<span class="elder-add-icon" aria-hidden="true">+</span>' +
      '<p class="elder-soon"><span lang="en">Add your family story here</span> <span lang="pt">Adicione aqui a história da sua família</span></p>' +
      '<p class="elder-add-tap"><span lang="en">Tap here to share a photo and a memory</span> <span lang="pt">Toque aqui para partilhar uma fotografia e uma memória</span></p>' +
      "</a>";
  }

  function storyCard(item) {
    var henry = item.id === "henry-santos-sr";
    var name = item.names || "Family story";
    var photo = item.photos && item.photos[0] ? item.photos[0] : "";
    var caption = henry
      ? "Volunteer and auctioneer who loved to sing and dance with his wife, Mary."
      : shortCaption(item.memory);
    var captionPt = henry
      ? "Voluntário e leiloeiro, que adorava cantar e dançar com a sua mulher, a Mary."
      : shortCaption(item.memoryPt);
    var shared = henry ? "his son, Briano" : (item.sharedBy || "a friend");
    var sharedPt = henry ? "Partilhado pelo seu filho, Briano" : ("Partilhado por " + (item.sharedByPt || item.sharedBy || "um amigo"));
    var sharedEn = henry ? "Shared by his son, Briano" : ("Shared by " + shared);
    return '<a class="elder-card elder-card-link" href="memories.html#memory-wall">' +
      (photo ? '<img class="elder-photo' + (henry ? " elder-photo-henry" : "") + '" src="' + escapeHtml(photo) + '" alt="' + escapeHtml(name) + '" loading="lazy">' : "") +
      '<h4 class="elder-name">' + escapeHtml(name) + "</h4>" +
      (caption ? '<p class="elder-story" lang="en">' + escapeHtml(caption) + "</p>" : "") +
      (captionPt ? '<p class="elder-story" lang="pt">' + escapeHtml(captionPt) + "</p>" : "") +
      '<p class="elder-shared"><span lang="en">' + escapeHtml(sharedEn) + '</span> <span lang="pt">' + escapeHtml(sharedPt) + "</span></p>" +
      "</a>";
  }

  function ordered(list) {
    var henry = [];
    var rest = [];
    list.forEach(function (item) {
      if (!item || !item.id) return;
      if (item.id === "henry-santos-sr") henry.push(item);
      else rest.push(item);
    });
    rest.sort(function (a, b) {
      return String(b.submittedAt || "").localeCompare(String(a.submittedAt || ""));
    });
    return henry.concat(rest);
  }

  function cardStep() {
    var card = track.querySelector(".elder-card");
    if (!card) return viewport.clientWidth;
    var styles = window.getComputedStyle(track);
    var gap = parseFloat(styles.columnGap || styles.gap) || 0;
    return card.getBoundingClientRect().width + gap;
  }

  function updateButtons() {
    var max = Math.max(0, viewport.scrollWidth - viewport.clientWidth - 2);
    prev.disabled = viewport.scrollLeft <= 2;
    next.disabled = viewport.scrollLeft >= max;
  }

  function scrollByCard(direction) {
    viewport.scrollBy({ left: direction * cardStep(), behavior: reduce ? "auto" : "smooth" });
  }

  function render(list) {
    var stories = ordered(list);
    if (!stories.length) return;
    var addCount = stories.length >= 4 ? 1 : 4 - stories.length;
    var html = stories.map(storyCard).join("");
    for (var i = 0; i < addCount; i++) html += addCardHtml();
    track.innerHTML = html;
    viewport.scrollLeft = 0;
    updateButtons();
    window.requestAnimationFrame(updateButtons);
  }

  slider.classList.add("is-ready");
  prev.addEventListener("click", function () { scrollByCard(-1); });
  next.addEventListener("click", function () { scrollByCard(1); });
  viewport.addEventListener("scroll", updateButtons, { passive: true });
  window.addEventListener("resize", updateButtons);
  window.addEventListener("load", updateButtons);
  if (window.ResizeObserver) {
    var resizeObserver = new ResizeObserver(updateButtons);
    resizeObserver.observe(viewport);
    resizeObserver.observe(track);
  }
  track.addEventListener("load", updateButtons, true);
  viewport.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); scrollByCard(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); scrollByCard(1); }
  });

  viewport.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: viewport.scrollLeft, moved: false };
  });
  viewport.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) {
      drag.moved = true;
      suppressClick = true;
      viewport.classList.add("is-dragging");
      viewport.scrollLeft = drag.left - dx;
    }
  });
  function endDrag() {
    if (!drag) return;
    viewport.classList.remove("is-dragging");
    drag = null;
    updateButtons();
  }
  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointercancel", endDrag);
  viewport.addEventListener("click", function (e) {
    if (!suppressClick) return;
    suppressClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  updateButtons();

  fetch("memories/index.json", { cache: "no-store" })
    .then(function (res) { return res.ok ? res.json() : []; })
    .then(function (data) {
      render(Array.isArray(data) ? data : []);
    })
    .catch(function () {
      updateButtons();
    });
})();
