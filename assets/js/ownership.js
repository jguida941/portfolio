// The page contains the recorded Java outcomes. Selections only change which
// observations to compare. Each Replay link already names its own operation.
(() => {
  "use strict";
  const study = document.querySelector("[data-investigation]");
  const operations = study.querySelector(".operations");
  const articles = study.querySelectorAll("[data-observation]");
  const reset = study.querySelector(".case-reset");
  const challenge = study.querySelector(".test-choice");
  const checks = challenge.querySelector(".pick");
  const opener = checks.querySelector("summary");
  const change = study.querySelector(".change-action");
  const feedback = challenge.querySelector("output");
  const rows = [...challenge.querySelectorAll("[data-check]")];
  const keys = rows.map((row) => row.dataset.check);

  function compare(names) {
    const selected = new Set((names ?? "identity").split(",").filter((key) => keys.includes(key)));
    for (const button of checks.querySelectorAll("button")) button.hidden = selected.has(button.value);
    checks.hidden = selected.size === rows.length;
    const failures = new Set();
    for (const row of rows) {
      row.hidden = !selected.has(row.dataset.check);
      if (!row.hidden) {
        for (const result of row.querySelectorAll("[data-failed]")) failures.add(result.dataset.failed);
      }
    }
    challenge.querySelector("table").hidden = !selected.size;
    let verdict;
    if (!selected.size) verdict = "Choose a test to see the results.";
    else if (!failures.size) verdict = "All four versions pass. Try an edit.";
    else if (failures.has("enhanced")) verdict = "My fix failed a selected test.";
    else if (failures.has("caller") && failures.has("returned")) {
      verdict = "Only my fix passes. Each trial let a different unsaved edit through.";
    } else if (failures.has("caller"))
      verdict = "Trial A still passes. Try editing the contact you get back.";
    else if (failures.has("returned")) verdict = "Trial B still passes. Try editing your original contact.";
    else verdict = "Both trials pass “Same object?” Either copy works here. Try an unsaved edit.";
    if (feedback.textContent !== verdict) feedback.textContent = verdict;
    feedback.hidden = false;
  }

  function keepVisible(control) {
    control.scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  // Tab and resize can both leave the focused control partly off screen.
  function keepKeyboardFocus() {
    const focused = document.activeElement;
    if (focused.matches(":is(#example, .test-choice) :focus-visible")) keepVisible(focused);
  }

  study.caseExample = {
    bind(choose, resetCase, preview, revise) {
      operations.hidden = false;
      // After the reader handles a choice, return to the compact trigger.
      // A tap need not focus the link. Other navigation keeps its own focus.
      operations.onclick = (event) => {
        if (event.defaultPrevented && !change.hidden) change.focus();
      };
      // The screen can shrink while the list stays open. Keep the
      // explored action in view without replacing it with the selection.
      function fitActions() {
        const focused = document.activeElement;
        const exploring = operations.contains(focused);
        change.hidden = !matchMedia("(max-width: 820px)").matches;
        if (change.hidden || exploring) change.setAttribute("aria-expanded", String(!change.hidden));
        keepKeyboardFocus();
        if (change.hidden && focused === change) operations.querySelector("[aria-current=true]").focus();
      }
      study.addEventListener("focusin", keepKeyboardFocus);
      window.addEventListener("resize", fitActions);
      fitActions();
      change.onclick = () =>
        change.setAttribute("aria-expanded", String(change.getAttribute("aria-expanded") !== "true"));
      // The live edit links and Source tab replace the static jump links.
      document.querySelector(".case-hero .actions").hidden = true;
      for (const article of articles) {
        const prediction = article.querySelector(".predict");
        const choices = prediction.querySelectorAll("button");
        prediction.hidden = false;
        for (const button of choices) {
          button.onclick = () => {
            const selected = button.getAttribute("aria-pressed") === "true";
            revise({ draft: selected ? null : button.textContent });
          };
        }
        const outcome = article.querySelector(".outcome");
        outcome.querySelector("summary").onclick = (event) => {
          event.preventDefault();
          revise({ run: !outcome.open });
          // The prediction above this control disappears on Show and returns on Hide.
          keepVisible(event.currentTarget);
        };
      }
      reset.onclick = resetCase;
      reset.hidden = false;
      for (const row of rows) {
        const key = row.dataset.check;
        const add = checks.querySelector('button[value="' + key + '"]');
        const remove = row.querySelector("button");
        remove.hidden = false;
        add.onclick = remove.onclick = () => {
          const selected = rows.filter((item) => (item === row ? item.hidden : !item.hidden));
          revise({ checks: selected.map((item) => item.dataset.check).join(",") });
          checks.open = false;
          (checks.hidden ? remove : opener).focus();
        };
      }
    },
    show(input, state) {
      compare(state.checks);
      change.setAttribute("aria-expanded", "false");
      for (const link of operations.querySelectorAll("a")) {
        link.setAttribute("aria-current", String(link.dataset.operation === input));
      }
      for (const article of articles) {
        article.hidden = article.dataset.observation !== input;
        const outcome = article.querySelector(".outcome");
        outcome.open = !article.hidden && state.run;
        const guess = !article.hidden && state.draft;
        for (const choice of article.querySelectorAll(".predict button")) {
          choice.setAttribute("aria-pressed", String(choice.textContent === guess));
        }
        const note = outcome.querySelector(".feedback");
        note.hidden = !outcome.open || !guess;
        if (!note.hidden) {
          note.textContent =
            (guess === note.dataset.answer ? "You got it. " : "You chose " + guess + ". ") +
            "Answer · " +
            note.dataset.answer;
        }
      }
    }
  };
})();
