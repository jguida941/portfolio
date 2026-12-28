(() => {
  "use strict";
  const links = document.querySelectorAll("[data-image-preview]");
  if (!links.length) return;
  links.forEach((link) => {
    const image = link.querySelector("img");
    if (!image) return;
    const notice = document.createElement("div");
    notice.className = "media-notice";
    notice.hidden = true;
    const message = document.createElement("p");
    message.setAttribute("role", "status");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "button";
    retry.textContent = "Retry image";
    notice.append(message, retry);
    link.after(notice);
    const fail = () => {
      link.hidden = true;
      notice.hidden = false;
      message.textContent =
        "This screenshot could not be loaded. The case study and source remain available below.";
    };
    image.addEventListener("error", fail);
    image.addEventListener("load", () => {
      if (!image.naturalWidth) return;
      const returnFocus = document.activeElement === retry;
      link.hidden = false;
      notice.hidden = true;
      if (returnFocus) link.focus();
    });
    retry.addEventListener("click", () => {
      image.loading = "eager";
      message.textContent = "Loading screenshot…";
      image.src = link.href;
    });
    if (image.complete && !image.naturalWidth) fail();
  });
  if (!window.HTMLDialogElement) return;
  const dialog = document.createElement("dialog");
  dialog.className = "screenshot-dialog";
  dialog.setAttribute("aria-label", "Artifact screenshot");
  const bar = document.createElement("div");
  bar.className = "dialog-bar";
  const close = document.createElement("button");
  close.className = "button";
  close.type = "button";
  close.textContent = "Close image";
  const media = document.createElement("div");
  media.className = "screenshot-media";
  const caption = document.createElement("p");
  caption.className = "minor";
  bar.append(close);
  dialog.append(bar, media, caption);
  document.body.append(dialog);
  let trigger,
    request = 0,
    timeout;
  function load() {
    const current = ++request;
    window.clearTimeout(timeout);
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "Loading screenshot…";
    media.replaceChildren(status);
    media.setAttribute("aria-busy", "true");
    const image = document.createElement("img");
    const original = trigger.querySelector("img");
    image.alt = original.alt;
    image.width = original.width;
    image.height = original.height;
    image.hidden = true;
    const fail = () => {
      if (current !== request) return;
      request += 1;
      window.clearTimeout(timeout);
      media.setAttribute("aria-busy", "false");
      status.textContent = "This screenshot could not be loaded. You can retry or return to the case study.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "button";
      retry.textContent = "Retry image";
      retry.addEventListener("click", () => {
        load();
        close.focus();
      });
      media.replaceChildren(status, retry);
    };
    image.addEventListener(
      "load",
      () => {
        if (current !== request || !image.isConnected) return;
        window.clearTimeout(timeout);
        status.remove();
        image.hidden = false;
        media.setAttribute("aria-busy", "false");
      },
      { once: true }
    );
    image.addEventListener("error", fail, { once: true });
    media.append(image);
    timeout = window.setTimeout(fail, 12000);
    image.src = trigger.href;
  }
  links.forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      trigger = link;
      caption.textContent = link.closest("figure")?.querySelector("figcaption")?.textContent || "";
      // Give the native dialog its return target even for pointer activation.
      link.focus({ preventScroll: true });
      dialog.showModal();
      load();
      close.focus();
    })
  );
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    // A queued close can follow the next action or a new image.
    if (dialog.open) return;
    request += 1;
    window.clearTimeout(timeout);
    media.replaceChildren();
  });
})();

// Enhance existing, readable sections. Selection is always visitor-controlled.
document.querySelectorAll("[data-switcher]").forEach((root) => {
  const list = root.querySelector("[role=tablist]");
  const tabs = [...list.querySelectorAll("button[aria-controls]")];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
  if (!tabs.length || panels.some((panel) => !panel || !root.contains(panel))) return;
  const select = (index, focus = false) => {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      const panel = panels[i];
      if (!selected && tab.getAttribute("aria-selected") === "true")
        panel.dispatchEvent(new Event("panelhide"));
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      // Keep the embedded window measurable even while hidden. A zero-size
      // Qt canvas can receive the last paint from an interrupted search.
      if (panel.parentElement.classList.contains("showcase-examples")) {
        panel.inert = !selected;
        panel.setAttribute("aria-hidden", String(!selected));
      } else panel.hidden = !selected;
    });
    // Only one panel fits in the address. Keep the other choice on this visit.
    const id = panels[index].id;
    history.replaceState({ ...history.state, [root.id]: id }, "", focus ? "#" + id : location.href);
    if (focus) tabs[index].focus();
  };
  tabs.forEach((tab, i) => {
    tab.setAttribute("role", "tab");
    panels[i].setAttribute("role", "tabpanel");
    panels[i].setAttribute("aria-labelledby", tab.id);
    panels[i].tabIndex = 0;
    tab.addEventListener("click", () => select(i, true));
    tab.addEventListener("keydown", (event) => {
      const next = {
        ArrowRight: (i + 1) % tabs.length,
        ArrowLeft: (i + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      select(next, true);
    });
  });
  const destination = () => {
    const target = document.getElementById(location.hash.slice(1));
    return panels.findIndex((panel) => target && panel.contains(target));
  };
  const initial = tabs.findIndex((tab) => tab.dataset.perspectiveTab === root.dataset.perspectiveDefault);
  const restore = () => {
    const active = destination();
    const saved = panels.findIndex((panel) => panel.id === history.state?.[root.id]);
    select(active >= 0 ? active : saved >= 0 ? saved : Math.max(initial, 0));
  };
  restore();
  window.addEventListener("popstate", (event) => {
    if (event.state) restore();
  });
  if (root.hasAttribute("data-perspective")) {
    document.querySelectorAll("[data-perspective-target]").forEach((link) => {
      const i = tabs.findIndex((tab) => tab.dataset.perspectiveTab === link.dataset.perspectiveTarget);
      if (i >= 0) link.addEventListener("click", () => select(i));
    });
    root.classList.add("perspective-enhanced");
  }
  window.addEventListener("hashchange", () => {
    const index = destination();
    if (index >= 0) select(index);
  });
  list.hidden = false;
});

// The same questions appear on Home, Projects and the Workbench. Browser
// reflow can scroll before resize, especially when the gallery changes columns.
(() => {
  "use strict";
  if (!document.querySelector(".project-investigation")) return;
  let width = window.innerWidth;
  let visible;
  function remember() {
    const link = document.activeElement;
    if (
      !link?.matches(":is(.project-investigation, .showcase, .perspective, .hero .actions) a:focus-visible")
    )
      return;
    const { top, bottom } = link.getBoundingClientRect();
    visible = bottom > 0 && top < innerHeight ? link : null;
  }
  document.addEventListener("focusin", remember);
  document.addEventListener("scroll", () => {
    // At the settled width respect a visitor scrolling away.
    if (innerWidth === width) remember();
  });
  window.addEventListener("resize", () => {
    width = innerWidth;
    if (visible === document.activeElement) visible.scrollIntoView({ block: "nearest", behavior: "instant" });
  });
})();

// Reading aids. Every page works without this block: disclosures and in-page links are plain HTML.
(() => {
  "use strict";
  // A link never lands on hidden content: open any disclosure that holds its target.
  const reveal = () => {
    let id = "";
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch (error) {
      return;
    }
    const target = id && document.getElementById(id);
    if (!target) return;
    let opened = false;
    const own = target.querySelector(":scope > details.reader");
    if (own && !own.open) {
      own.open = true;
    }
    for (
      let box = target.closest("details");
      box;
      box = box.parentElement && box.parentElement.closest("details")
    ) {
      if (!box.open) {
        box.open = true;
        opened = true;
      }
    }
    if (opened) target.scrollIntoView();
  };
  window.addEventListener("hashchange", reveal);
  reveal();
  window.addEventListener("beforeprint", () =>
    document.querySelectorAll("details").forEach((box) => {
      box.open = true;
    })
  );

  // Mark the section being read in the case-study section bar.
  const bar = document.querySelector(".section-nav");
  if (!bar) return;
  const pairs = [];
  bar.querySelectorAll('a[href^="#"]').forEach((link) => {
    const section = document.getElementById(link.hash.slice(1));
    if (section) pairs.push([section, link]);
  });
  let current = null,
    queued = false;
  const mark = () => {
    queued = false;
    // The reading line sits just under the bar once it is stuck to the top; before that, no section is current.
    const line = Math.max(0, Math.min(bar.getBoundingClientRect().bottom, bar.offsetHeight)) + 48;
    let found = null;
    pairs.forEach(([section, link]) => {
      if (section.getBoundingClientRect().top <= line) found = link;
    });
    if (found === current) return;
    if (current) current.removeAttribute("aria-current");
    current = found;
    if (!current) return;
    current.setAttribute("aria-current", "location");
    const left = current.offsetLeft,
      right = left + current.offsetWidth; // the sticky bar is the offset parent
    if (left < bar.scrollLeft) bar.scrollLeft = left - 16;
    else if (right > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = right - bar.clientWidth + 16;
  };
  const request = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(mark);
    }
  };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  mark();
})();
