/* The picture viewer: click a thumbnail in a project and it opens on the page, with its
   words under it. Arrow keys or the buttons go through that project's pictures; Escape,
   the close button or a click outside closes it. Works with or without the 3D office. */

const dlg = document.createElement("dialog");
dlg.id = "viewer";
dlg.setAttribute("aria-label", "Picture");
dlg.innerHTML = `<div class="frame"><img alt=""></div>
  <div class="bar"><p></p><span class="count"></span>
  <button type="button" class="prev" aria-label="Previous picture">‹</button>
  <button type="button" class="next" aria-label="Next picture">›</button>
  <button type="button" class="close">Close</button></div>`;
document.body.append(dlg);
const img = dlg.querySelector("img"), words = dlg.querySelector("p"), count = dlg.querySelector(".count");
const prev = dlg.querySelector(".prev"), next = dlg.querySelector(".next");
let set = [], at = 0;

function show(i) {
  at = (i + set.length) % set.length;
  const a = set[at], pic = a.querySelector("img");
  img.src = a.getAttribute("href");
  img.alt = pic.alt;
  words.textContent = a.querySelector("span")?.textContent || pic.alt;
  count.textContent = set.length > 1 ? `${at + 1} of ${set.length}` : "";
  prev.hidden = next.hidden = set.length < 2;
}

document.addEventListener("click", (e) => {
  const a = e.target.closest(".shots a");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  set = [...a.closest(".shots").querySelectorAll("a")];
  show(set.indexOf(a));
  dlg.showModal();
});
prev.addEventListener("click", () => show(at - 1));
next.addEventListener("click", () => show(at + 1));
dlg.querySelector(".close").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") { show(at - 1); e.preventDefault(); }
  if (e.key === "ArrowRight") { show(at + 1); e.preventDefault(); }
  e.stopPropagation();          // keep the office's own keys (walking, Escape) out of it
});
