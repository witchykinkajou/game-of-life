// One-tap check-ins without a full reload (B-151, ui.md principle 1).
// Every check-in and Undo button is a plain form that works with no script.
// With it, the form is posted with fetch, and the home screen that comes back
// (after the 303, or a refusal's 409 page) replaces <main>. If the request
// fails, the form is submitted the plain way instead.

let busy = false;
// Counts taps, so a foreground refresh that started before a tap never lands on top of it.
let taps = 0;

/**
 * Puts the <main> of a fetched page in place of this one's.
 * @param {Response} res
 * @returns {Promise<boolean>} false if the reply had no <main>
 */
async function swapMain(res) {
  const next = new DOMParser().parseFromString(await res.text(), "text/html").querySelector("main");
  const current = document.querySelector("main");
  if (next === null || current === null) return false;
  current.replaceWith(next);
  return true;
}

/**
 * @param {HTMLFormElement} form
 * @param {string} tracker the tracker id in the form's data-checkin
 */
async function send(form, tracker) {
  busy = true;
  taps += 1;
  try {
    const res = await fetch(form.action, { method: "POST", body: new FormData(form) });
    if (!(await swapMain(res))) {
      form.submit();
      return;
    }
    // Focus back on the tracker's button: "· In" after a check-in, the plain one after Undo.
    const button = document.querySelector(`main form[data-checkin="${tracker}"] button`);
    if (button instanceof HTMLButtonElement) button.focus();
  } catch {
    // The network failed, not the server: post the plain way, which shows whatever comes back.
    form.submit();
  } finally {
    busy = false;
  }
}

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const tracker = form.dataset["checkin"];
  if (tracker === undefined) return;
  event.preventDefault();
  // A second tap while the first is on its way does nothing.
  if (!busy) void send(form, tracker);
});

// The home-screen app can sit open overnight. When it comes back to the front,
// fetch the home screen again, so a check-in never shows "In" for yesterday.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || busy) return;
  const tapsBefore = taps;
  fetch("/")
    .then(async (res) => {
      // A tap since the fetch began has a newer page: keep it.
      if (res.ok && !busy && taps === tapsBefore) await swapMain(res);
    })
    .catch(() => {
      // Offline: what's on screen stays until the next tap.
    });
});
