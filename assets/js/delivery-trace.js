// Choose which recorded send mode to read. Every value is already in the HTML.
(() => {
  const trace = document.querySelector(".vd-trace");
  if (!trace) return;
  const group = trace.querySelector(".vd-switch");
  const buttons = [...group.querySelectorAll("button")];
  const panels = [...trace.querySelectorAll("[data-vd-panel]")];
  const notes = [...trace.querySelectorAll("[data-vd-note]")];
  function show(button) {
    const mode = button.dataset.vdMode;
    for (const choice of buttons) choice.setAttribute("aria-pressed", String(choice === button));
    for (const panel of panels) panel.setAttribute("aria-hidden", String(panel.dataset.vdPanel !== mode));
    for (const note of notes) note.setAttribute("aria-hidden", String(note.dataset.vdNote !== mode));
  }
  const study = trace.closest("[data-investigation]");
  const display = (mode) => show(buttons.find((button) => button.dataset.vdMode === mode) || buttons[0]);
  let choose = display;
  buttons.forEach((button, i) => {
    button.addEventListener("click", () => choose(button.dataset.vdMode));
    button.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const offset = event.key === "ArrowRight" ? 1 : -1;
      const next = buttons[(i + offset + buttons.length) % buttons.length];
      next.focus();
      choose(next.dataset.vdMode);
    });
  });
  if (study) {
    study.caseExample = {
      show: display,
      bind(select, reset) {
        choose = select;
        const control = trace.querySelector("[data-vd-reset]");
        control.hidden = false;
        control.onclick = reset;
        group.hidden = false;
      }
    };
  } else {
    // Only the public mode belongs in the return URL. Leave the featured tab intact.
    choose = (mode) => {
      display(mode);
      const url = new URL(location.href);
      url.searchParams.set("input", mode);
      history.replaceState(history.state, "", url);
    };
    const restore = () => display(new URL(location.href).searchParams.get("input"));
    restore();
    window.addEventListener("popstate", restore);
    group.hidden = false;
  }
})();
