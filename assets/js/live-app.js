// One lazy Python runtime per panel. The launcher owns all application-specific behavior.
(() => {
  "use strict";

  document.querySelectorAll("[data-live-app]").forEach((host) => {
    if (typeof WebAssembly !== "object") return;
    const part = (name) => host.querySelector("[data-live-" + name + "]");
    const start = part("start"),
      back = part("back"),
      stage = part("stage"),
      status = part("status");
    const help = part("help"),
      wait = part("wait"),
      progress = part("progress");
    const minimum = Number(host.dataset.liveMinWidth) || 0;
    const address = (name) => new URL(host.dataset[name], document.baseURI).href;
    const preference = () => host.querySelector("[data-live-rest] input:checked")?.value || "";
    stage.style.minWidth = minimum + "px";
    const loading = () => host.dataset.liveState === "loading";
    let pending,
      report = "",
      failed = false,
      importFailures = 0;

    function show(state) {
      const running = state === "running",
        loading = state === "loading";
      host.dataset.liveState = state;
      start.hidden = state !== "resting";
      back.hidden = !(loading || running);
      stage.inert = !running;
      wait.hidden = !loading;
      if (!loading) progress.textContent = "";
      status.textContent = failed ? host.dataset.liveFailed : running ? report : "";
      host.querySelectorAll("[data-live-when]").forEach((element) => {
        element.hidden = element.dataset.liveWhen !== (running ? "running" : "resting");
      });
    }

    async function load() {
      const runtime = address("liveRuntime");
      // Browsers may remember a rejected module. Only a failed import needs
      // a fresh URL on the next explicit Start. Never retry in the background.
      const retry = importFailures ? "?retry=" + importFailures : "";
      const { loadPyodide } = await import(runtime + "pyodide.mjs" + retry).catch((error) => {
        importFailures++;
        throw error;
      });
      const python = await loadPyodide({ indexURL: runtime, stdout() {}, stderr() {} });
      if (loading()) progress.textContent = host.dataset.liveUnpacking;
      const [archive, launcher] = await Promise.all(
        [address("liveArchive"), address("liveLauncher")].map(async (url) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error(url + " " + response.status);
          return response;
        })
      );
      python.unpackArchive(await archive.arrayBuffer(), "zip", { extractDir: "/app" });
      return { python, source: await launcher.text() };
    }

    async function open() {
      show("loading");
      back.focus({ preventScroll: true });
      try {
        // Reopening while a request is pending shares the same download. If the
        // visitor has left the panel, defer Qt startup until it is visible again.
        if (!host.liveApp) {
          if (!progress.textContent) progress.textContent = host.dataset.liveLoading;
          pending ??= load();
          const { python, source } = await pending;
          if (!loading()) return;
          progress.textContent = host.dataset.livePreparing;
          python._module.qtContainerElements = [stage];
          python.globals.set("panel_input", host.dataset.liveInput);
          python.globals.set("panel_report", (text) => {
            report = text;
            if (host.dataset.liveState === "running") status.textContent = report;
          });
          python.runPython(source);
          host.liveApp = { python };
          pending = null;
        }
        const { python } = host.liveApp;
        python.globals.set("panel_choice", preference());
        python.runPython("panel_open(panel_choice)");
        show("running");
      } catch {
        // The transfer is shared while pending. A rejection cannot be reused,
        // and only a visitor still waiting for it should see a failure.
        pending = null;
        if (!loading()) return;
        failed = true;
        const restore = document.activeElement === back;
        show("failed");
        if (restore) help.focus({ preventScroll: true });
      }
    }

    function close() {
      if (host.liveApp) host.liveApp.python.runPython("panel_pause()");
      show(failed ? "failed" : "resting");
    }

    help.addEventListener("click", () => {
      const details = document.getElementById(help.getAttribute("aria-controls"));
      details.hidden = !details.hidden;
      help.setAttribute("aria-expanded", String(!details.hidden));
    });
    // Native buttons in the disclosure also reach the canvas controls by keyboard.
    host.querySelectorAll("[data-live-command]").forEach((button) => {
      button.addEventListener("click", () => {
        const { python } = host.liveApp;
        python.globals.set("panel_command", button.dataset.liveCommand);
        python.runPython("panel_invoke(panel_command)");
      });
    });
    host.closest('[role="tabpanel"], .route-section')?.addEventListener("panelhide", () => {
      if (loading()) close();
      else if (host.dataset.liveState === "running") host.liveApp.python.runPython("panel_pause()");
    });
    start.addEventListener("click", open);
    back.addEventListener("click", () => {
      close();
      start.focus({ preventScroll: true });
    });

    function resize() {
      const enabled = host.clientWidth >= minimum;
      const closing = !enabled && host.hasAttribute("data-live-enabled");
      const focus = document.activeElement;
      const restore = closing && host.contains(focus) && !part("rest").contains(focus);
      if (closing) close();
      host.toggleAttribute("data-live-enabled", enabled);
      part("tools").hidden = !enabled;
      // A disappearing app control should return to the selected illustration.
      if (restore) part("rest").querySelector("input:checked")?.focus();
    }
    show("resting");
    resize();
    // A zero-height block follows the available width. Changing controls or
    // captions can resize the host itself. Deferring to another frame would
    // let a pending import fail after the panel has already become too narrow.
    const width = host.appendChild(document.createElement("div"));
    new ResizeObserver(resize).observe(width);
  });
})();
