// One selection drives the demonstration and its review. The links, source and
// results are present in the document even if this enhancement never starts.
(() => {
  "use strict";
  const study = document.querySelector("[data-investigation]");
  const reader = study.querySelector(".case-reader");
  const { initial, revealing, start } = reader.dataset;
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const indexed = (selector, key) => new Map(all(reader, selector).map((el) => [el.dataset[key], el]));
  const paths = indexed("[data-path]", "path");
  const snippets = indexed("[data-code]", "code");
  const menu = reader.querySelector("[data-file]");
  const buttons = all(reader, "[data-read]");
  const modes = buttons.map((el) => el.dataset.read);
  const link = reader.querySelector("[data-permalink]");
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
    const panels = all(example, "[data-observation]");
    const courses = all(example, 'tr[id^="why-"]');
    const routes = all(example, 'a[href^="#why-"]');
    return {
      bind(choose, reset) {
        choice.onchange = () => choose(choice.value);
        example.querySelector("[data-reveal]").onclick = (event) =>
          choose(event.currentTarget.dataset.reveal);
        example.querySelector(".case-reset").onclick = reset;
        for (const route of routes) {
          route.addEventListener("click", () => choose(route.getAttribute("href").slice(5)));
        }
        example.querySelector(".observation-actions").hidden = false;
        const summary = example.querySelector("[data-course-summary]");
        if (summary) summary.hidden = false;
      },
      show(input) {
        const action = example.querySelector("[data-reveal]");
        const next =
          input === revealing ? paths.get(input).querySelector("[data-try]").dataset.try : revealing;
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
      line.textContent = text;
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

  const reflow = new ResizeObserver(() => revealMark(reader.querySelector(".selected-line")));

  function fromURL() {
    const { searchParams: q, hash } = new URL(location.href);
    const node = hash.startsWith("#why-") ? hash.slice(5) : null;
    const requested = paths.has(node) ? node : q.get("input");
    const draft = history.state?.draft;
    const input = paths.has(requested) && (requested !== "custom" || draft) ? requested : initial;
    const view = q.get("review");
    const file = hash.startsWith("#read-") ? hash.slice(6) : q.get("file");
    return {
      input,
      draft,
      run: q.get("run") === "1",
      view: modes.includes(view) ? view : "code",
      file: snippets.has(file) ? file : null,
      line: Number(q.get("line"))
    };
  }

  function address(state) {
    const url = new URL(location.href);
    const q = url.searchParams;
    for (const key of ["input", "review", "file", "line", "run"]) q.delete(key);
    if (state.input !== initial || state.view !== "code" || state.run || state.file)
      q.set("input", state.input);
    if (state.view !== "code") q.set("review", state.view);
    if (state.file) q.set("file", state.file);
    if (state.line) q.set("line", state.line);
    if (state.run) q.set("run", "1");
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
    // Reading and focus order follow the comparison, including at narrow widths.
    for (const id of show) shelf.append(snippets.get(id));
    points = all(shelf, "[data-code]:not([hidden]) .marked");
    // A scenario can start in the middle of a shared test. Explicit exploration
    // (including a copied line) wins over that starting point.
    const preferred = state.line || (menu.value === test ? Number(path.dataset.testLine) : null);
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
    reader.querySelector("[data-position]").textContent =
      "Line " + active.dataset.line + " · " + (points.indexOf(active) + 1) + " of " + points.length;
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
    choose(initial);
  }

  function jump(input) {
    commit({ input, view: "code", run: Boolean(demonstration.runnable) }, { activate: true, hash: start });
    const heading = example.querySelector("h2");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    example.scrollIntoView();
  }

  function showLine() {
    const line = reader.querySelector(".selected-line");
    const rect = line.getBoundingClientRect();
    const nav = document.querySelector(".section-nav");
    if (rect.bottom > innerHeight - 12 || rect.top < nav.offsetHeight) {
      line.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }

  demonstration.bind(choose, reset);
  for (const button of buttons) {
    button.onclick = () => {
      commit({ ...current, view: button.dataset.read, file: null, line: null }, { hash: "source" });
      if (current.view === "test") showLine();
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
      next.scrollIntoView({ block: "nearest" });
    };
  }
  for (const a of all(reader, "[data-more]")) {
    a.onclick = (event) => {
      event.preventDefault();
      commit({ ...current, view: "code", file: a.dataset.more, line: null }, { hash: "source" });
      const heading = snippets.get(a.dataset.more).querySelector("h3");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      showLine();
    };
  }
  for (const a of all(reader, "[data-try]")) {
    a.onclick = (event) => {
      event.preventDefault();
      jump(a.dataset.try);
    };
  }
  const hero = document.querySelector(".case-hero .primary");
  hero.onclick = (event) => {
    event.preventDefault();
    jump(revealing);
  };
  const original = fromURL();
  reader.querySelector(".reader-controls").hidden = false;
  render(original, true);
  reader.querySelector(".line-controls").hidden = false;
  // Native fragment navigation keeps the active example. The draft is local to
  // this history entry and is never put into an address or a shared line link.
  window.addEventListener("popstate", () => {
    const state = fromURL();
    if (
      current.input === "custom" &&
      !history.state &&
      new URL(location.href).searchParams.get("input") === "custom"
    ) {
      history.replaceState({ draft: current.draft }, "", location.href);
      return;
    }
    render(state, true);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) render(fromURL(), true);
    else if (location.hash === "#source" && (current.view === "test" || current.line))
      requestAnimationFrame(showLine);
  });
})();
