"use strict";

(function () {
  const studioPanel = document.getElementById("panel-studio");
  const recipePanel = document.getElementById("panel-recipe");
  const aiPanel = document.getElementById("panel-ai");
  const tabs = document.querySelectorAll(".tabbar .tab");
  const toast = document.getElementById("toast");

  function showTab(name) {
    const studio = name === "studio";
    aiPanel.hidden = name !== "ai";
    studioPanel.hidden = !studio;
    recipePanel.hidden = name !== "recipe";
    document.body.classList.toggle("tab-studio", studio);
    document.body.classList.toggle("tab-recipe", name === "recipe");
    for (let i = 0; i < tabs.length; i += 1) {
      const on = tabs[i].dataset.tab === name;
      tabs[i].classList.toggle("on", on);
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    try { sessionStorage.setItem("active-tab", name); } catch (e) { /* ignore */ }
  }

  for (let i = 0; i < tabs.length; i += 1) {
    tabs[i].addEventListener("click", function () { showTab(tabs[i].dataset.tab); });
  }

  let initial = "studio";
  try {
    if (location.hash === "#recipe") initial = "recipe";
    else if (["recipe","ai"].includes(sessionStorage.getItem("active-tab"))) initial = sessionStorage.getItem("active-tab");
  } catch (e) { /* ignore */ }
  showTab(initial);

  function showToast(text) {
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    window.setTimeout(function () { toast.hidden = true; }, 2800);
  }

  try {
    if (sessionStorage.getItem("pwa-updated") === "1") {
      sessionStorage.removeItem("pwa-updated");
      showToast("새 버전으로 업데이트됐어요");
    }
  } catch (e) { /* ignore */ }

  if (!("serviceWorker" in navigator)) return;
  let refreshing = false;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    try { sessionStorage.setItem("pwa-updated", "1"); } catch (e) { /* ignore */ }
    location.reload();
  });
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  });
})();
