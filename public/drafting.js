// "Drafting..." while the game master works (B-157). The goal form posts the
// plain way and the call can take 10 to 20 seconds. This script only changes
// the button's words and stops a second tap from posting the goal twice.

for (const form of document.querySelectorAll("form[data-drafting]")) {
  if (!(form instanceof HTMLFormElement)) continue;
  const button = form.querySelector("button[data-drafting-button]");
  if (!(button instanceof HTMLButtonElement)) continue;
  const label = button.textContent;
  form.addEventListener("submit", (event) => {
    if (button.disabled) {
      event.preventDefault();
      return;
    }
    button.textContent = "Drafting...";
    button.disabled = true;
  });
  // Coming back with the Back gesture shows the page from the cache: make the button usable again.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    button.textContent = label;
    button.disabled = false;
  });
}
