const navLinks = [...document.querySelectorAll("nav a")];
const sections = navLinks.map(link => document.querySelector(link.hash));
const header = document.querySelector("header");
const languageLink = header.querySelector(".language");

function updateNav() {
  const line = header.offsetHeight + 52;
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  let current = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= line) current = i;
  });
  if (atEnd) current = sections.length - 1;
  languageLink.hash = current ? navLinks[current].hash : "";
  navLinks.forEach((link, i) => {
    if (i === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", updateNav, { passive: true });
window.addEventListener("resize", updateNav);
updateNav();

const dialogs = [...document.querySelectorAll("dialog")];
function setResult(dialog, done) {
  const button = dialog.querySelector("button");
  dialog.querySelector(".before").hidden = done;
  dialog.querySelector(".after").hidden = !done;
  button.textContent = done ? button.dataset.next : button.dataset.start;
}

for (const dialog of dialogs) {
  const button = dialog.querySelector("button");
  button.dataset.start = button.textContent;
  button.addEventListener("click", () => setResult(dialog, !dialog.querySelector(".before").hidden));
  // Only intentional dismissals change history. The browser can deliver a
  // queued "close" event after Forward has already reopened this dialog.
  function dismiss(event) {
    event.preventDefault();
    if (history.state?.caseOpened) history.back();
    else location.replace("#products");
  }
  dialog.addEventListener("cancel", dismiss);
  dialog.querySelector(".close").addEventListener("click", dismiss);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dismiss(event);
  });
}

// Keep case links shareable and let Back close the overlay without losing scroll.
let returnLink;
function openFromHash() {
  for (const dialog of dialogs) {
    const selected = location.hash === "#" + dialog.id;
    if (selected && !dialog.open) {
      returnLink = document.querySelector('.case[href="#' + dialog.id + '"]');
      setResult(dialog, false);
      for (const details of dialog.querySelectorAll("details")) details.open = false;
      dialog.showModal();
      dialog.scrollTop = 0;
    } else if (!selected && dialog.open) {
      dialog.close();
    }
  }
  if (returnLink && !dialogs.some(dialog => dialog.open)) {
    returnLink.focus({ preventScroll: true });
    returnLink = undefined;
  }
}
document.querySelectorAll(".case").forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({ caseOpened: true }, "", link.hash);
    openFromHash();
  });
});
// Wait for hashchange. During popstate Chrome still resets focus to the fragment.
window.addEventListener("hashchange", openFromHash);
openFromHash();
