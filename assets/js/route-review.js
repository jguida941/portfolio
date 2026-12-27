// The shared reader owns selection and history. This exercise selects recorded
// runs. It never computes a priority or adds a floating-point price in JavaScript.
(() => {
  "use strict";
  const study = document.querySelector("[data-investigation]");
  const lab = study.querySelector(".route-lab");
  const select = lab.querySelector("#scenario");
  const slider = lab.querySelector("[type=range]");
  const instruction = study.querySelector("#move-instruction");
  const panels = [...lab.querySelectorAll("[data-observation]")];
  const stops = panels
    .filter((p) => p.hasAttribute("data-stop"))
    .sort((a, b) => a.dataset.stop - b.dataset.stop);
  const graphs = [...lab.querySelectorAll("[data-graph]")];
  const steps = lab.querySelector(".route-steps");
  const targets = [...steps.querySelectorAll("button")];
  const diagnosis = study.querySelector("#overview .disclosure");
  const review = study.querySelector(".route-checks");
  const checks = [...review.querySelectorAll("input")];
  const output = review.querySelector("output");
  const current = () => panels.find((panel) => !panel.hidden);
  const result = () => current().querySelector(".route-result");

  function clearQuestion(panel = current()) {
    diagnosis.open = false;
    for (const detail of panel.querySelectorAll("details[open]")) detail.open = false;
    panel.querySelector(".route-answer span").textContent = "";
    for (const button of panel.querySelectorAll("[data-pick]")) button.setAttribute("aria-pressed", "false");
  }

  // Use the outcome on each displayed run, including report-only failures.
  // Wording and formatting never decide whether a check passed.
  function decide() {
    const selected = checks
      .filter((c) => c.checked)
      .map((c) => panels.find((p) => p.dataset.observation === c.value));
    if (!selected.length) {
      output.textContent = "No checks selected. No approval decision yet.";
      return;
    }
    const runs = ".route-result > dl[data-reader-result] > div";
    const results = [...selected[0].querySelectorAll(runs)].map((row) => {
      const version = row.dataset.edition;
      const passed = runs + '[data-edition="' + version + '"] > dd > em.pass';
      const miss = selected.find((panel) => !panel.querySelector(passed));
      const result = document.createElement("span");
      const title = document.createElement("b");
      title.textContent = row.querySelector("dt").textContent;
      result.append(
        title,
        miss
          ? "Fails · " + miss.querySelector("h3").textContent
          : "Passes " + selected.length + (selected.length === 1 ? " check" : " checks")
      );
      result.className = miss ? "miss" : "pass";
      return result;
    });
    output.replaceChildren(...results);
  }

  study.caseExample = {
    restart: clearQuestion,
    bind(choose, reset, preview) {
      // Only moving a node continues an open comparison. Read the native
      // disclosure now, including a click whose toggle event is still queued.
      function move(input, apply = choose) {
        const open = result().open;
        apply(input);
        result().open = open;
      }
      select.onchange = () => choose(select.value);
      for (const graph of graphs) {
        const label = graph.querySelector("th");
        const open = document.createElement("button");
        open.type = "button";
        open.textContent = label.textContent;
        // A wrapped name can be partly in view when Tab lands on it.
        open.onfocus = () => {
          if (open.matches(":focus-visible")) open.scrollIntoView({ block: "nearest", behavior: "instant" });
        };
        open.onclick = () => {
          choose(graph.dataset.graph);
          result().open = true;
          const summary = result().querySelector("summary");
          summary.focus({ preventScroll: true });
          summary.scrollIntoView({ block: "center" });
        };
        label.replaceChildren(open);
      }
      for (const button of targets) {
        button.onclick = () => move(button.dataset.target);
      }
      // Follow the gesture live. Only the completed choice belongs in Back history.
      const position = () => stops[slider.valueAsNumber].dataset.observation;
      slider.oninput = () => move(position(), preview);
      slider.onchange = () => move(position());
      lab.querySelector(".case-reset").onclick = () => {
        clearQuestion();
        checks.forEach((c) => (c.checked = false));
        decide();
        reset();
      };
      for (const panel of panels) {
        const answer = panel.querySelector(".route-answer");
        clearQuestion(panel);
        for (const button of panel.querySelectorAll("[data-pick]")) {
          button.onclick = () => {
            for (const other of panel.querySelectorAll("[data-pick]")) {
              other.setAttribute("aria-pressed", String(other === button));
            }
            // Prepare the feedback inside the answer. Native disclosure alone
            // determines when it becomes visible and readable.
            answer.querySelector("span").textContent =
              button.dataset.pick === answer.dataset.best
                ? "You found the cheaper route. "
                : "Check the sum. ";
          };
        }
        panel.querySelector(".route-guess").hidden = false;
      }
      lab.querySelector(".observation-actions").hidden = false;
      lab.classList.add("interactive");
      review.onchange = () => {
        output.setAttribute("aria-live", "polite");
        decide();
      };
      // Restore an earlier approval decision quietly, even if the browser
      // restored the checks without a change event.
      window.addEventListener("pageshow", () => {
        output.setAttribute("aria-live", "off");
        decide();
      });
      review.hidden = false;
    },
    show(input) {
      select.value = input;
      for (const graph of graphs) {
        graph.querySelector("button").setAttribute("aria-pressed", String(graph.dataset.graph === input));
      }
      const previous = current();
      const active = panels.find((p) => p.dataset.observation === input);
      if (active !== previous) clearQuestion(previous);
      for (const panel of panels) panel.hidden = panel !== active;
      steps.hidden = !targets.some((button) => button.dataset.target === input);
      if (!steps.hidden) {
        for (const button of targets)
          button.setAttribute("aria-pressed", String(button.dataset.target === input));
      }
      const stop = active.dataset.stop;
      slider.parentElement.hidden = instruction.hidden = stop === undefined;
      if (stop !== undefined) {
        slider.value = stop;
        slider.setAttribute("aria-valuetext", active.querySelector("figcaption span").textContent);
      }
    }
  };
})();
