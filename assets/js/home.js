// Restore public choices for this visit. The model owns the results.
(() => {
  "use strict";

  // Skip keeps this visit. A new fragment entry starts without the choices
  // saved by the tabs and examples. Preserve them without serializing a form.
  document.querySelector(".skip-link").addEventListener("click", (event) => {
    const link = event.currentTarget;
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      location.hash === link.hash
    )
      return;
    const choices = history.state;
    event.preventDefault();
    location.hash = link.hash;
    history.replaceState(choices, "");
  });

  // Traversing two entries of this document does not rerun startup.
  const onVisit = (restore) => {
    restore();
    window.addEventListener("popstate", (event) => {
      if (event.state) restore();
    });
  };
  const choices = document.querySelectorAll(".route-choice input[type=radio]");
  onVisit(() => {
    for (const choice of choices) {
      choice.checked = history.state?.route ? choice.value === history.state.route : choice.defaultChecked;
    }
  });
  for (const choice of choices) {
    choice.addEventListener("change", () => {
      history.replaceState({ ...history.state, route: choice.value }, "");
    });
  }

  const fields = ["firstName", "lastName", "phone", "address"];
  const sameRecord = (left, right) => fields.every((field) => left[field] === right[field]);

  document.querySelectorAll("[data-mini-contact]").forEach((form) => {
    const box = form.closest(".mini-demo");
    const fieldset = form.querySelector("fieldset");
    if (fieldset) fieldset.disabled = true;
    if (!box) return;

    const input = form.querySelector("[data-name]");
    const original = form.querySelector("[data-original-name]");
    const results = box.querySelector("[data-results]");
    const lesson = box.querySelector("[data-lesson]");
    const correctName = box.querySelector("[data-correct-name]");
    const incorrectName = box.querySelector("[data-incorrect-name]");
    const incorrectRecord = box.querySelector("[data-incorrect-record]");
    const correctStatus = box.querySelector("[data-correct-status]");
    const incorrectStatus = box.querySelector("[data-incorrect-status]");
    const dataElement = box.querySelector("[data-home-contact-data]");

    if (lesson) {
      lesson.setAttribute("role", "status");
      lesson.setAttribute("aria-live", "polite");
      lesson.setAttribute("aria-atomic", "true");
    }
    const unavailable = () => {
      if (fieldset) fieldset.disabled = true;
      if (results) results.hidden = true;
      if (input) input.removeAttribute("aria-invalid");
      if (lesson)
        lesson.textContent =
          "This illustration is unavailable. Open the full example below to read the recorded comparison.";
    };
    if (
      ![
        fieldset,
        input,
        original,
        results,
        lesson,
        correctName,
        incorrectName,
        incorrectRecord,
        correctStatus,
        incorrectStatus,
        dataElement
      ].every(Boolean)
    ) {
      unavailable();
      return;
    }

    const model = globalThis.ContactUpdateModel;
    let initial;
    let preset;
    try {
      if (!model || typeof model.runUpdate !== "function") throw new Error("Missing model");
      const data = JSON.parse(dataElement.textContent);
      initial = data.initial;
      preset = data.presets?.find((item) => item.id === "reveal")?.values;
      if (
        !initial ||
        !preset ||
        !fields.every((field) => typeof initial[field] === "string" && typeof preset[field] === "string")
      )
        throw new Error("Missing example values");
      // This compact view displays one changed field. Keep its other proposed fields
      // tied to the stored record and verify its intended blank-address rejection.
      if (preset.lastName !== initial.lastName || preset.phone !== initial.phone) {
        throw new Error("The compact example needs unchanged last name and phone values");
      }
      const baseline = model.runUpdate(initial, preset, "correct");
      if (
        baseline.status !== "rejected" ||
        baseline.rejectedField !== "address" ||
        baseline.message !== "address must not be null or blank" ||
        !sameRecord(baseline.stored, initial)
      )
        throw new Error("Unexpected example baseline");
    } catch (error) {
      unavailable();
      return;
    }

    const full = box.querySelector(".mini-footer a");
    // Store only a preset ID and the decision to run it. Never persist typed text.
    const remember = (ran) => {
      const id =
        input.value === initial.firstName ? "earlier" : input.value === preset.firstName ? "reveal" : null;
      const previous = history.state?.contact;
      if ((previous?.id || null) !== id || (id && previous?.ran !== ran)) {
        history.replaceState({ ...history.state, contact: id ? { id, ran } : null }, "");
      }
      return id;
    };
    const clear = (message) => {
      const url = new URL(full.href);
      const selection = remember(false);
      url.searchParams.set("input", selection || "reveal");
      full.href = url.href;
      full.textContent = selection ? "Open full example" : "Open the " + preset.firstName + " example";
      results.hidden = true;
      correctName.textContent = "";
      incorrectName.textContent = "";
      correctStatus.textContent = "";
      incorrectStatus.textContent = "";
      incorrectRecord.classList.remove("bad");
      input.removeAttribute("aria-invalid");
      lesson.textContent = message;
    };
    input.addEventListener("input", () => {
      clear("Inputs changed. Run the comparison again to see what each version keeps.");
    });
    original.addEventListener("click", () => {
      input.value = initial.firstName;
      clear(
        "The proposed name now matches the stored name. Run the comparison to see whether these inputs reveal the bug."
      );
      input.focus();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        const proposed = { ...preset, firstName: input.value };
        const good = model.runUpdate(initial, proposed, "correct");
        const bad = model.runUpdate(initial, proposed, "incorrect");
        const expectedRejection =
          good.status === "rejected" &&
          bad.status === "rejected" &&
          good.rejectedField === bad.rejectedField &&
          good.message === bad.message;
        if (
          !expectedRejection ||
          !sameRecord(good.stored, initial) ||
          !["firstName", "address"].includes(good.rejectedField)
        ) {
          throw new Error("Unexpected comparison result");
        }
        const changed = !sameRecord(bad.stored, initial);
        correctName.textContent = good.stored.firstName;
        incorrectName.textContent = bad.stored.firstName;
        incorrectRecord.classList.toggle("bad", changed);
        correctStatus.textContent = "Unchanged · check passes";
        incorrectStatus.textContent = changed ? "Changed before rejection" : "Unchanged · check passes";

        if (good.rejectedField === "firstName") {
          input.setAttribute("aria-invalid", "true");
          correctStatus.textContent = "Rejected before any change";
          incorrectStatus.textContent = "Rejected before any change";
          lesson.textContent =
            good.message.replace(/^firstName/, "First name") +
            ". Both versions stop at the first field, so neither changes the stored name. Try a short, nonblank name.";
        } else if (changed) {
          input.removeAttribute("aria-invalid");
          lesson.textContent =
            "Both reject the blank address. Only the incorrect version keeps “" +
            bad.stored.firstName +
            "”. This input exposes the unwanted change.";
        } else {
          input.removeAttribute("aria-invalid");
          lesson.textContent =
            "Both checks pass. Saving “" +
            initial.firstName +
            "” over “" +
            initial.firstName +
            "” leaves no visible change, so these inputs hide the bug.";
        }
        results.hidden = false;
        remember(true);
      } catch (error) {
        unavailable();
      }
    });

    fieldset.disabled = false;
    onVisit(() => {
      const saved = history.state?.contact;
      input.value = saved?.id === "earlier" ? initial.firstName : preset.firstName;
      clear("Run the comparison to see what each version keeps.");
      if (saved?.ran && ["earlier", "reveal"].includes(saved.id)) form.requestSubmit();
    });
  });
})();
