(function () {
  var wall = document.getElementById("memory-wall");
  var empty = document.getElementById("memory-empty");
  var filters = document.getElementById("memory-filters");
  var form = document.getElementById("memory-form");
  var statusEl = document.getElementById("memory-form-status");
  var thanks = document.getElementById("memory-thanks");
  var viewer = document.getElementById("photo-viewer");
  var memories = [];
  var photos = [];
  var viewerIndex = 0;
  var lastFocus = null;

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function decadeLabel(item) {
    if (item.decade) return item.decade;
    var match = String(item.year || "").match(/(18|19|20)\d{2}/);
    if (!match) return "";
    return Math.floor(Number(match[0]) / 10) * 10 + "s";
  }

  function render(decade) {
    var list = memories.filter(function (item) {
      return !decade || decadeLabel(item) === decade;
    });
    wall.innerHTML = "";
    photos = [];
    if (!memories.length) {
      empty.hidden = false;
      filters.hidden = true;
      return;
    }
    empty.hidden = true;
    list.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "memory-card";
      var photoHtml = "";
      (item.photos || []).forEach(function (src, i) {
        var photoIndex = photos.length;
        photos.push({
          full: src,
          alt: (item.names || "Family memory") + (item.year ? ", " + item.year : ""),
        });
        photoHtml += '<button type="button" class="memory-photo" data-photo-index="' + photoIndex + '">' +
          '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(item.names || "Family memory") + '" loading="lazy">' +
          "</button>";
      });
      card.innerHTML = photoHtml +
        (item.names ? '<h3 class="memory-names">' + escapeHtml(item.names) + "</h3>" : "") +
        (item.year ? '<p class="memory-year">' + escapeHtml(item.year) + "</p>" : "") +
        (item.occasion ? '<p class="memory-occasion"><span lang="en">' + escapeHtml(item.occasion) + "</span>" +
          (item.occasionPt ? ' <span lang="pt">' + escapeHtml(item.occasionPt) + "</span>" : "") + "</p>" : "") +
        (item.memory ? '<p class="memory-text" lang="en">' + escapeHtml(item.memory) + "</p>" : "") +
        (item.memoryPt ? '<p class="memory-text" lang="pt">' + escapeHtml(item.memoryPt) + "</p>" : "") +
        '<p class="memory-by"><span lang="en">Shared by ' + escapeHtml(item.sharedBy || "a friend") +
        '</span> <span lang="pt">Partilhado por ' + escapeHtml(item.sharedByPt || item.sharedBy || "um amigo") + "</span></p>";
      wall.appendChild(card);
    });
    if (!list.length) {
      wall.innerHTML = '<p class="memory-none"><span lang="en">No memories from that decade yet.</span> <span lang="pt">Ainda não há memórias dessa década.</span></p>';
    }
  }

  function buildFilters() {
    var decades = [];
    memories.forEach(function (item) {
      var decade = decadeLabel(item);
      if (decade && decades.indexOf(decade) === -1) decades.push(decade);
    });
    decades.sort().reverse();
    if (!decades.length) {
      filters.hidden = true;
      return;
    }
    filters.hidden = false;
    filters.innerHTML = '<button type="button" class="memory-filter is-on" data-decade=""><span lang="en">All</span> <span lang="pt">Todas</span></button>';
    decades.forEach(function (decade) {
      filters.innerHTML += '<button type="button" class="memory-filter" data-decade="' + escapeHtml(decade) + '">' + escapeHtml(decade) + "</button>";
    });
  }

  function showPhoto(i) {
    if (!photos.length || !viewer) return;
    viewerIndex = (i + photos.length) % photos.length;
    var photo = photos[viewerIndex];
    var img = document.getElementById("photo-viewer-img");
    img.src = photo.full;
    img.alt = photo.alt;
    document.getElementById("photo-viewer-count").textContent = (viewerIndex + 1) + " / " + photos.length;
  }

  function openViewer(i, opener) {
    lastFocus = opener || document.activeElement;
    showPhoto(i);
    viewer.hidden = false;
    document.body.classList.add("photo-viewer-open");
    viewer.querySelector(".photo-viewer-close").focus();
  }

  function closeViewer() {
    if (!viewer || viewer.hidden) return;
    viewer.hidden = true;
    document.body.classList.remove("photo-viewer-open");
    document.getElementById("photo-viewer-img").removeAttribute("src");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (wall) {
    fetch("memories/index.json", { cache: "no-store" })
      .then(function (res) { return res.ok ? res.json() : []; })
      .then(function (data) {
        memories = Array.isArray(data) ? data : [];
        memories.sort(function (a, b) {
          return String(b.submittedAt || "").localeCompare(String(a.submittedAt || ""));
        });
        buildFilters();
        render("");
      })
      .catch(function () {
        memories = [];
        render("");
      });

    filters.addEventListener("click", function (e) {
      var btn = e.target.closest(".memory-filter");
      if (!btn) return;
      filters.querySelectorAll(".memory-filter").forEach(function (el) { el.classList.remove("is-on"); });
      btn.classList.add("is-on");
      render(btn.getAttribute("data-decade") || "");
    });

    wall.addEventListener("click", function (e) {
      var btn = e.target.closest(".memory-photo");
      if (!btn) return;
      openViewer(parseInt(btn.getAttribute("data-photo-index"), 10) || 0, btn);
    });
  }

  if (viewer) {
    viewer.querySelector(".photo-viewer-close").addEventListener("click", closeViewer);
    viewer.querySelector(".photo-viewer-prev").addEventListener("click", function () { showPhoto(viewerIndex - 1); });
    viewer.querySelector(".photo-viewer-next").addEventListener("click", function () { showPhoto(viewerIndex + 1); });
    document.addEventListener("keydown", function (e) {
      if (!viewer || viewer.hidden) return;
      if (e.key === "Escape") closeViewer();
      if (e.key === "ArrowLeft") showPhoto(viewerIndex - 1);
      if (e.key === "ArrowRight") showPhoto(viewerIndex + 1);
    });
  }

  if (!form) return;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    statusEl.hidden = true;
    var api = window.BJM_MEMORY_API;
    if (!api) {
      statusEl.hidden = false;
      statusEl.innerHTML = '<span lang="en">The memory form is not connected yet. Please email bjmhall@outlook.com.</span><span lang="pt">O formulário ainda não está ligado. Envie um email para bjmhall@outlook.com.</span>';
      return;
    }
    var photosInput = form.querySelector('input[name="photos"]');
    if (photosInput.files.length > 3) {
      statusEl.hidden = false;
      statusEl.innerHTML = '<span lang="en">Please choose no more than 3 photos.</span><span lang="pt">Escolha no máximo 3 fotografias.</span>';
      return;
    }
    var data = new FormData(form);
    var button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    fetch(api.replace(/\/$/, "") + "/api/memories", { method: "POST", body: data })
      .then(function (res) { return res.json().then(function (body) { return { ok: res.ok, body: body }; }); })
      .then(function (result) {
        button.disabled = false;
        if (!result.ok || !result.body.ok) {
          statusEl.hidden = false;
          statusEl.textContent = (result.body && result.body.error) || (document.documentElement.lang === "pt" ? "Não foi possível enviar a memória. Tente outra vez." : "The memory could not be sent. Please try again.");
          return;
        }
        form.hidden = true;
        thanks.hidden = false;
        thanks.focus();
      })
      .catch(function () {
        button.disabled = false;
        statusEl.hidden = false;
        statusEl.textContent = document.documentElement.lang === "pt" ? "Não foi possível enviar a memória. Tente outra vez ou envie um email para bjmhall@outlook.com." : "The memory could not be sent. Please try again or email bjmhall@outlook.com.";
      });
  });
})();
