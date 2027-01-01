/* Live memory endpoint. Local preview uses the dev server. */
window.BJM_MEMORY_API_LIVE = "https://family-memories-a8f4.apps.grok.bot";
window.BJM_MEMORY_API = (function () {
  var host = window.location.hostname;
  if (host === "127.0.0.1" || host === "localhost") return "http://127.0.0.1:8787";
  return window.BJM_MEMORY_API_LIVE || "";
})();
