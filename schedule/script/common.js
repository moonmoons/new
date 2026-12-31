(() => {
  "use strict";
  const RELEASE_VERSION = "20261231-2";
  const views = {
    home: { main: "./main.html" },
    portfolio: { sidebar: "./layout/sidebar_portfolid.html", main: "./board.html" },
    history: { sidebar: "./layout/sidebar.html", main: "./history/page_main.html" }
  };
  const requests = new WeakMap();

  async function loadFragment(container, path) {
    if (!container) return false;
    requests.get(container)?.abort();
    const controller = new AbortController();
    requests.set(container, controller);
    container.setAttribute("aria-busy", "true");
    try {
      const url = new URL(path, document.baseURI);
      url.searchParams.set("v", RELEASE_VERSION);
      const response = await fetch(url, {
        cache: "no-cache",
        signal: controller.signal
      });
      if (!response.ok) throw new Error("HTTP " + response.status + ": " + path);
      const html = await response.text();
      if (controller.signal.aborted) return false;
      container.innerHTML = html;
      return true;
    } catch (error) {
      if (error.name === "AbortError") return false;
      console.error(error);
      const message = document.createElement("p");
      message.className = "error-message";
      message.textContent = "내용을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
      container.replaceChildren(message);
      return false;
    } finally {
      if (requests.get(container) === controller) {
        requests.delete(container);
        container.setAttribute("aria-busy", "false");
      }
    }
  }

  function selectMenu(links, selected) {
    links.forEach(link => {
      const active = link === selected;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function bindEvents() {
    document.addEventListener("click", async event => {
      const link = event.target.closest("a.load-page[data-page]");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const success = await loadFragment(document.getElementById("main-content"), link.dataset.page);
      if (success) selectMenu(document.querySelectorAll(".load-page"), link);
    });

    document.addEventListener("submit", event => {
      if (event.target.id !== "boardForm") return;
      event.preventDefault();
      const form = event.target;
      const title = form.elements.title.value.trim();
      const content = form.elements.content.value.trim();
      const status = document.getElementById("boardStatus");
      if (!title || !content) {
        status.textContent = "제목과 내용을 모두 입력해 주세요.";
        return;
      }
      const post = document.createElement("article");
      post.className = "post";
      const heading = document.createElement("h2");
      heading.textContent = title;
      const body = document.createElement("p");
      body.textContent = content;
      post.append(heading, body);
      document.getElementById("postList").prepend(post);
      form.reset();
      status.textContent = "게시글이 추가되었습니다.";
    });
  }

  async function init() {
    bindEvents();
    const viewName = document.body.dataset.view || "home";
    const view = views[viewName] || views.home;
    const sidebar = document.getElementById("sidebar");
    await Promise.all([
      loadFragment(document.getElementById("header"), "./layout/header.html").then(ok => {
        if (ok) {
          const links = document.querySelectorAll(".nav-button");
          selectMenu(links, Array.from(links).find(link => link.dataset.view === viewName));
        }
      }),
      loadFragment(document.getElementById("footer"), "./layout/footer.html"),
      view.sidebar ? loadFragment(sidebar, view.sidebar).then(ok => {
        if (ok) {
          const links = sidebar.querySelectorAll(".load-page");
          selectMenu(links, Array.from(links).find(link => link.classList.contains("active")));
        }
      }) : Promise.resolve(),
      loadFragment(document.getElementById("main-content"), view.main)
    ]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
