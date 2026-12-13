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
  if (atEnd) {
    const target = navLinks.findIndex(link => link.hash === location.hash);
    current = target > 0 && sections[target].getBoundingClientRect().top >= 0 ? target : sections.length - 1;
  }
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
let pendingTrigger;
function openFromHash() {
  for (const dialog of dialogs) {
    const selected = location.hash === "#" + dialog.id;
    if (selected && !dialog.open) {
      returnLink = pendingTrigger || document.querySelector('.case[href="#' + dialog.id + '"]');
      pendingTrigger = undefined;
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
document.querySelectorAll(".case, .launch").forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pendingTrigger = link;
    history.pushState({ caseOpened: true }, "", link.hash);
    openFromHash();
  });
});
// Wait for hashchange. During popstate Chrome still resets focus to the fragment.
window.addEventListener("hashchange", openFromHash);
window.addEventListener("hashchange", updateNav);
openFromHash();

// Both product repositories publish a bilingual data file. Never load remote
// scripts or insert HTML from a feed. File copies keep the reviewed snapshot.
const projects = {memory: "agent-memory-hub", privacy: "local-privacy-sanitize"};
const englishPage = document.documentElement.lang === "en";

function validProduct(data, project) {
  const text = (s, limit) => typeof s === "string" && s.trim() && s.length <= limit &&
    !/[<>@\u0000-\u001f\u202a-\u202e\u2066-\u2069]|:\/\//.test(s);
  if (data?.schema !== 1 || data.repository !== "AsherChenShi/" + project ||
      typeof data.version !== "string" || !/^v\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(data.version)) return false;
  return [data.zh, data.en].every(copy => text(copy?.intro, 460) &&
    Array.isArray(copy.sections) && copy.sections.length <= 12 &&
    copy.sections.every(title => text(title, 72)));
}

function updateStudy(dialog, data) {
  const hub = dialog.id === "memory";
  const {version, study} = data;
  const old = hub ? "v0.4.0" : "v0.2.7";
  const heading = dialog.querySelector(".detail > h3");
  const line = heading.nextElementSibling;
  const valid = Array.isArray(study) && study.length === (hub ? 3 : 5) &&
    study[0] > 0 && study[0] <= 100000 && study.every(n => Number.isSafeInteger(n) &&
      n >= 0 && n <= study[0]) && (hub || (study[1] > study[2] && study[3] > study[4]));
  if (hub && !valid && version !== old) heading.append(" · " + old);
  if (!valid) return;
  const [n, a, b, c, d] = study;
  const bold = s => {
    const label = document.createElement("strong");
    label.textContent = s;
    return label;
  };
  if (hub) {
    if (englishPage) line.replaceChildren("For " + n + " MultiHop-RAG questions, the top 10 results contained all the evidence for ",
      bold(a + " questions"), " with the segmented baseline and ", bold(b),
      " with DEN fast retrieval. This project benchmark measures retrieval only. It does not score final answers.");
    else line.replaceChildren("从 MultiHop-RAG 抽取 " + n + " 道题，逐题看前 10 条结果。原来的分段检索找齐了 ",
      bold(a + " 道"), "题的全部证据，DEN 快速检索找齐了 ", bold(b + " 道"), "。这项自测未评估 AI 最终回答。");
    dialog.querySelector(".detail-links a:last-child").href =
      "https://github.com/AsherChenShi/agent-memory-hub/blob/" + version + "/docs/public-dataset-benchmark.md";
  } else if (englishPage) {
    line.replaceChildren("I tested version " + version.slice(1) + " on " + n + " synthetic examples. False positives fell ",
      bold("from " + a + " to " + b), ". Cases with missed redactions fell ", bold("from " + c + " to " + d),
      ". These figures apply only to this test set.");
  } else {
    line.replaceChildren("我用 " + n + " 条合成样本回测了 " + version.slice(1) + " 版。该组样本中，误报从 ",
      bold(a + " 条降到 " + b + " 条"), "，应替换却漏检的样本从 ", bold(c + " 条降到 " + d + " 条"),
      "。这组结果只适用于本次测试。");
  }
}

function showProject(id, data) {
  if (!validProduct(data, projects[id])) return;
  const dialog = document.getElementById(id);
  const card = document.querySelector('article .case[href="#' + id + '"]').closest("article");
  const copy = englishPage ? data.en : data.zh;
  for (const node of [card, dialog]) {
    const label = node.querySelector(".category").lastChild;
    label.textContent = label.textContent.split(" · ")[0] + " · " + data.version;
  }
  if (id === "memory") {
    const trial = dialog.querySelector(".detail-links .button");
    trial.href = "https://github.com/AsherChenShi/agent-memory-hub/releases/tag/" + data.version;
    card.querySelector(".trial").href = trial.href;
    trial.firstChild.textContent = (englishPage ? "Try " : "试用 ") + data.version + " ";
    if (data.version !== "v0.4.0") dialog.querySelector(".benchmarks summary").append(" · v0.4.0");
  }
  updateStudy(dialog, data);
  const notes = document.createElement("details");
  notes.className = "benchmarks project-guide";
  notes.addEventListener("toggle", () => {
    if (!notes.open || !dialog.open) return;
    const topBar = dialog.querySelector(".dialog-top");
    dialog.scrollTop += notes.getBoundingClientRect().top - topBar.getBoundingClientRect().bottom - 8;
  });
  const title = document.createElement("summary");
  title.textContent = englishPage ? "From the project README" : "查看项目说明与使用目录";
  const intro = document.createElement("p");
  intro.textContent = copy.intro;
  notes.append(title, intro);
  const guide = (id === "memory" ? dialog.querySelector(".benchmarks a") : dialog.querySelector(".detail-links .button"));
  for (const section of copy.sections) {
    const item = document.createElement("a");
    const slug = section.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, "").replace(/ /g, "-");
    if (!slug) continue;
    item.href = guide.href + "#" + encodeURIComponent(slug);
    item.target = "_blank";
    item.rel = "noopener noreferrer";
    item.textContent = section;
    notes.append(item);
  }
  dialog.querySelector(".detail-links").after(notes);
}

async function loadProject(id) {
  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), 8000);
  try {
    const response = await fetch("https://raw.githubusercontent.com/AsherChenShi/" +
      projects[id] + "/portfolio-feed/product.json", {
        credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: timer.signal
      });
    if (!response.ok) return;
    const body = await response.text();
    if (body.length < 12000) showProject(id, JSON.parse(body));
  } catch {
    // A missing, delayed or invalid feed leaves this project usable offline.
  } finally {
    clearTimeout(stop);
  }
}
if (location.origin === "https://asherchenshi.github.io") {
  Object.keys(projects).forEach(loadProject);
}
