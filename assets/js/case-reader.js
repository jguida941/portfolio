// One selection drives the demonstration and its review. The links, source and
// results are present in the document even if this enhancement never starts.
(() => {
  "use strict";
  const study = document.querySelector("[data-investigation]");
  const reader = study.querySelector(".case-reader");
  const { initial, start } = reader.dataset;
  const hero = document.querySelector(".case-hero .primary");
  const inputOf = (link) => new URL(link.href).searchParams.get("input");
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const indexed = (selector, key) => new Map(all(reader, selector).map((el) => [el.dataset[key], el]));
  const paths = indexed("[data-path]", "path");
  const snippets = indexed("[data-code]", "code");
  const menu = reader.querySelector("[data-file]");
  const buttons = all(reader, "[data-read]");
  const modes = buttons.map((el) => el.dataset.read);
  const link = reader.querySelector("[data-permalink]");
  const steps = reader.querySelector(".line-controls");
  const example = document.getElementById(start);
  const evidence = document.getElementById("evidence");
  const proof = document.createElement("p");
  proof.className = "reading-context";
  const outcome = document.createElement("p");
  outcome.className = "selected-result";
  evidence.querySelector("h2").after(proof, outcome);
  let current;
  let points = [];

  // The two recorded widgets differ only in the presentation of the result.
  // A course links to an existing row in the complete result table.
  function recordings() {
    const choice = example.querySelector("#scenario");
    const action = example.querySelector("[data-reveal]");
    const contrast = action.dataset.reveal;
    const panels = all(example, "[data-observation]");
    const courses = all(example, 'tr[id^="why-"]');
    const routes = all(example, 'a[href^="#why-"]');
    return {
      // Restart the named investigation. Bare URLs still use their historical default.
      resetInput: inputOf(hero),
      bind(choose, reset) {
        choice.onchange = () => choose(choice.value);
        action.onclick = () => choose(action.dataset.reveal);
        example.querySelector(".case-reset").onclick = reset;
        example.querySelector(".observation-actions").hidden = false;
        const summary = example.querySelector("[data-course-summary]");
        if (summary) summary.hidden = false;
      },
      show(input) {
        const next = input === contrast ? inputOf(paths.get(input).querySelector("[data-try]")) : contrast;
        action.dataset.reveal = next;
        action.textContent = "Try “" + paths.get(next).querySelector("strong").textContent + "” →";
        choice.value = input;
        for (const panel of panels) panel.hidden = panel.dataset.observation !== input;
        for (const row of courses) {
          const selected = row.id === "why-" + input;
          row.classList.toggle("is-selected", selected);
          if (!selected) continue;
          const [id, needs, result, why] = [...row.cells].map((cell) => cell.innerText.trim());
          example.querySelector("[data-course-title]").textContent = id + " · " + result;
          example.querySelector("[data-course-reason]").textContent =
            why === "None needed"
              ? needs === "None"
                ? "No prerequisites. This course can be taken immediately."
                : "Ready after " + needs + "."
              : why[0].toUpperCase() + why.slice(1) + ".";
        }
        routes.forEach((a) => a.classList.toggle("is-selected", a.getAttribute("href") === "#why-" + input));
      }
    };
  }
  const demonstration = study.caseExample || recordings();

  // Give line numbers to the existing text. Never interpret an excerpt as markup.
  for (const snippet of snippets.values()) {
    const body = snippet.querySelector("code");
    const marked = snippet.dataset.marks.split(" ").map(Number);
    const rows = body.textContent.split("\n").map((text, i) => {
      const line = document.createElement("span");
      line.className = "review-line";
      line.dataset.line = Number(snippet.dataset.first) + i;
      line.classList.toggle("marked", marked.includes(Number(line.dataset.line)));
      // Prefer a break at a call or member access to splitting an identifier.
      // A soft break adds no characters to a copied source line.
      const parts = text.split(/(?=\(|\.[a-zA-Z_]|::)/);
      line.append(...parts.flatMap((part, i) => (i ? [document.createElement("wbr"), part] : [part])));
      return line;
    });
    body.replaceChildren(...rows.flatMap((line, i) => (i ? ["\n", line] : [line])));
  }

  // Wrapping changes the source height even when the scroll area is capped.
  // Move only the inner pane. Leave ordinary reading, focus and history alone.
  function revealMark(line, center = false) {
    const box = line.closest("pre");
    const mark = line.getBoundingClientRect();
    const pane = box.getBoundingClientRect();
    if (!center && mark.top >= pane.top && mark.bottom <= pane.bottom) return;
    box.scrollTop += mark.top - pane.top - Math.max(0, (box.clientHeight - mark.height) / 2);
  }

  // A shorter window can hide a mark without changing its pane's size.
  function followStep() {
    if (document.activeElement?.matches("[data-step]:focus-visible")) showLine(true);
  }
  window.addEventListener("resize", followStep);
  const reflow = new ResizeObserver(() => {
    revealMark(reader.querySelector(".selected-line"));
    followStep();
  });

  // A fragment inside a result opens its native disclosure without scripts.
  // With the reader active, land at the action and let run control the reveal.
  const replay = document.getElementById(location.hash.slice(1))?.matches("[data-reader-result]");
  function fromURL() {
    const address = new URL(location.href);
    const { searchParams: q, hash } = address;
    const node = hash.startsWith("#why-") ? hash.slice(5) : null;
    // Resolve the incoming link once, even on paste or open-in-new-tab.
    // A course link chooses a new example. Discard the previous excerpt
    // and persist the course before a section link replaces the fragment.
    if (paths.has(node) && document.getElementById(hash.slice(1))) {
      q.set("input", node);
      for (const key of ["review", "file", "line"]) q.delete(key);
    } else if (hash.startsWith("#proof-") && !q.has("input")) {
      // Never infer an example from a receipt shared by several inputs.
      const matching = [...paths.values()].filter((path) => path.dataset.proof === hash.slice(7));
      if (matching.length === 1) q.set("input", matching[0].dataset.path);
    }
    // An explicit excerpt must also survive the next section link.
    if (hash.startsWith("#read-") && snippets.has(hash.slice(6))) q.set("file", hash.slice(6));
    if (replay && !current) address.hash = start;
    const requested = q.get("input");
    // A new fragment starts without state. Mark even unanswered visits so
    // Back never borrows a later prediction for the same question.
    const draft = history.state
      ? history.state.draft
      : (requested || initial) === current?.input
        ? current.draft
        : null;
    if (!history.state || address.href !== location.href) history.replaceState({ draft }, "", address);
    const input = paths.has(requested) && (requested !== "custom" || draft) ? requested : initial;
    const view = q.get("review");
    const file = q.get("file");
    return {
      input,
      draft,
      checks: q.get("checks"),
      run: q.get("run") === "1",
      view: modes.includes(view) ? view : "code",
      file: snippets.has(file) ? file : null,
      line: Number(q.get("line"))
    };
  }

  function address(state) {
    const url = new URL(location.href);
    const q = url.searchParams;
    for (const key of ["input", "review", "file", "line", "run", "checks"]) q.delete(key);
    if (state.input !== initial || state.view !== "code" || state.run || state.file)
      q.set("input", state.input);
    if (state.view !== "code") q.set("review", state.view);
    if (state.file) q.set("file", state.file);
    if (state.line) q.set("line", state.line);
    if (state.run) q.set("run", "1");
    if (state.checks != null) q.set("checks", state.checks);
    return url;
  }

  function render(state, activate = false) {
    current = state;
    const path = paths.get(state.input);
    const { main, compare, test, proof: role } = path.dataset;
    if (activate) demonstration.show(state.input, state);
    const name = path.querySelector("strong").textContent;
    for (const el of all(study, "[data-selected]")) {
      el.textContent = name;
      el.hidden = false;
    }
    const title = reader.querySelector("[data-context]");
    title.textContent = "Selected example · " + name;
    title.hidden = false;
    for (const candidate of paths.values()) {
      candidate.setAttribute("aria-hidden", String(candidate !== path));
      candidate.inert = candidate !== path;
    }
    for (const label of all(evidence, "[data-receipt]")) {
      const row = label.closest(".evidence-row");
      const relevant = label.dataset.receipt === role;
      if (row) row.classList.toggle("is-selected", relevant);
      if (relevant) proof.textContent = name + " · " + (row ? label.textContent : "Recorded native tests");
    }
    // Summarize the same visible observation at the evidence, independently of
    // the excerpt under inspection. The aggregate test result has its own scope.
    const result = all(example, "[data-reader-result]").find(
      (el) => !el.closest('[hidden], [aria-hidden="true"]')
    );
    outcome.hidden = !result;
    if (result) {
      if (result.matches("dl")) {
        outcome.replaceChildren(
          ...all(result, "dt").map((dt) => {
            const row = document.createElement("span");
            row.textContent = dt.textContent + " · " + dt.nextElementSibling.textContent;
            return row;
          })
        );
      } else outcome.textContent = result.innerText.trim().replace(/\s+/g, " ");
    }
    const show =
      state.view === "compare" ? [compare, main] : [state.file || (state.view === "test" ? test : main)];
    const activeView =
      show.length === 2 ? "compare" : show[0] === test ? "test" : show[0] === main ? "code" : null;
    for (const button of buttons)
      button.setAttribute("aria-pressed", String(button.dataset.read === activeView));
    menu.value = show.includes(state.file) ? state.file : show.at(-1);
    const shelf = reader.querySelector(".source-focus-list");
    shelf.classList.toggle("comparing", show.length === 2);
    for (const [id, snippet] of snippets) snippet.hidden = !show.includes(id);
    // Moving a pane resets its scroll position. Only reorder a reversed pair.
    if (show.length === 2 && shelf.querySelector("[data-code]:not([hidden])") !== snippets.get(compare)) {
      snippets.get(main).before(snippets.get(compare));
    }
    points = all(shelf, "[data-code]:not([hidden]) .marked");
    // A scenario can start in the middle of a shared excerpt. Explicit exploration
    // (including a copied line) wins over that starting point.
    const startLine =
      menu.value === test ? path.dataset.testLine : menu.value === main ? path.dataset.mainLine : null;
    const preferred = state.line || Number(startLine);
    const selected =
      points.find(
        (el) => el.closest("[data-code]").dataset.code === menu.value && Number(el.dataset.line) === preferred
      ) || points.find((el) => el.closest("[data-code]").dataset.code === menu.value);
    const active = selected || points[0];
    reader.querySelector(".selected-line")?.classList.remove("selected-line");
    active.classList.add("selected-line");
    revealMark(active, true);
    reflow.disconnect();
    reflow.observe(active.closest("pre"));
    reflow.observe(active.closest("code"));
    reader.querySelector("[data-current-line]").textContent = "Line " + active.dataset.line;
    reader.querySelector("[data-step-count]").textContent =
      points.indexOf(active) + 1 + " of " + points.length;
    for (const button of all(reader, "[data-step]")) button.disabled = points.length < 2;
    const url = address({ ...state, file: menu.value, line: active.dataset.line });
    url.hash = "source";
    link.href = url.href;
    link.hidden = state.input === "custom";
  }

  function commit(state, { replace = false, activate = false, hash } = {}) {
    const url = address(state);
    if (hash) url.hash = hash;
    else if (url.hash.startsWith("#why-") && url.hash !== "#why-" + state.input) url.hash = start;
    const method = replace || url.href === location.href ? "replaceState" : "pushState";
    history[method]({ draft: state.draft }, "", url);
    render(state, activate);
  }

  function choose(input, run = false, draft = null) {
    const replace = input === "custom" && current?.input === "custom" && !run;
    commit({ input, view: "code", run, draft }, { activate: true, replace, hash: start });
  }

  function reset() {
    for (const open of all(study, "details[open]")) open.open = false;
    for (const option of all(study, 'input[type="radio"]')) option.checked = option.defaultChecked;
    choose(demonstration.resetInput ?? initial);
  }

  function ordinaryClick(event) {
    return !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0;
  }

  function jump(event) {
    if (!ordinaryClick(event)) return;
    event.preventDefault();
    const link = event.currentTarget;
    const run = new URL(link.href).searchParams.get("run") === "1";
    const input = inputOf(link);
    // Starting the same question is different from visiting a section of it.
    if (input === current.input) demonstration.restart?.();
    commit({ input, view: "code", run, checks: current.checks }, { activate: true, hash: start });
    if (example.contains(link)) return;
    const heading = example.querySelector("h2");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    example.scrollIntoView();
  }

  // The inner scroll already exposes the mark. Move the page only as far
  // as needed, keeping the explanation with its source when it fits.
  function showLine(stepping = false) {
    const line = reader.querySelector(".selected-line");
    const bar = getComputedStyle(steps);
    const pinned = bar.position === "sticky";
    const top = document.querySelector(".section-nav").offsetHeight + 12;
    const excerpt = line.closest("[data-code]").getBoundingClientRect();
    const pane = line.closest("pre").getBoundingClientRect();
    const reserve = pinned
      ? steps.offsetHeight
      : stepping
        ? steps.getBoundingClientRect().bottom - excerpt.bottom
        : 0;
    const bottom = innerHeight - reserve;
    const room = bottom - top - 12;
    const target =
      stepping && excerpt.height <= room
        ? excerpt
        : stepping && pane.height <= room
          ? pane
          : line.getBoundingClientRect();
    // A stacked excerpt ends at the controls. Otherwise reveal the nearest edge.
    const end = stepping && !pinned ? excerpt.bottom : target.bottom;
    const shift =
      pinned && target === excerpt
        ? excerpt.bottom - bottom
        : Math.min(target.top - top, Math.max(0, end - bottom + 12));
    if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
  }

  // Show, Hide and test selection update this visit, including the line link.
  function revise(choice) {
    commit({ ...current, ...choice }, { replace: true, activate: true });
  }
  // A preview follows the current reading context without writing browser history.
  demonstration.bind(choose, reset, (input) => render({ ...current, input }, true), revise);
  for (const button of buttons) {
    button.onclick = () => {
      commit({ ...current, view: button.dataset.read, file: null, line: null }, { hash: "source" });
      // Keep the Test control in the tab order. A wrapped assertion can be
      // taller than the pane that actually displays it.
      if (current.view === "test") {
        reader
          .querySelector(".selected-line")
          .closest("pre")
          .scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    };
  }
  menu.onchange = () =>
    commit({ ...current, view: "code", file: menu.value, line: null }, { hash: "source" });
  for (const button of all(reader, "[data-step]")) {
    button.onclick = () => {
      const index = points.findIndex((point) => point.classList.contains("selected-line"));
      const next = points[(index + Number(button.dataset.step) + points.length) % points.length];
      const file = next.closest("[data-code]").dataset.code;
      commit({ ...current, file, line: Number(next.dataset.line) }, { replace: true, hash: "source" });
      showLine(true);
    };
  }
  for (const a of all(reader, "[data-more]")) {
    a.onclick = (event) => {
      if (!ordinaryClick(event)) return;
      event.preventDefault();
      commit({ ...current, view: "code", file: a.dataset.more, line: null }, { hash: "source" });
      const heading = snippets.get(a.dataset.more).querySelector("h3");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      showLine();
    };
  }
  for (const link of [hero, ...all(study, "[data-try]")]) link.onclick = jump;
  // After replaceState, Firefox can resolve a relative section link against
  // the earlier query. Change just the fragment of the current address.
  // Native traversal still owns scrolling, focus, Back and modified clicks.
  study.closest("main").addEventListener("click", (event) => {
    if (event.defaultPrevented || !ordinaryClick(event) || !location.search) return;
    const link = event.target.closest('a[href^="#"]');
    const hash = link?.getAttribute("href");
    if (!hash || hash === location.hash) return;
    event.preventDefault();
    location.hash = hash;
  });
  const original = fromURL();
  reader.querySelector(".reader-controls").hidden = false;
  render(original, true);
  steps.hidden = false;
  window.addEventListener("popstate", () => render(fromURL(), true));
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) return render(fromURL(), true);
    // Firefox can still scroll to the original static target on arrival.
    // Correct a missed landing only on a new visit.
    const comparison = location.hash === "#source" && current.view === "compare" && !current.line;
    const landing = comparison
      ? document.getElementById("source")
      : replay
        ? example.querySelector("h2")
        : evidence.querySelector("[data-receipt]:target");
    if (landing && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
      const rect = landing.getBoundingClientRect();
      if (rect.top < document.querySelector(".section-nav").offsetHeight || rect.bottom > innerHeight) {
        landing.scrollIntoView({ behavior: "instant" });
      }
    } else if (
      (location.hash === "#source" || location.hash.startsWith("#read-")) &&
      (current.view === "test" || current.line)
    )
      requestAnimationFrame(() => showLine());
  });
})();
