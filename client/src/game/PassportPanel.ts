import { ASSETS } from "./assets";
import { DAY_ONE_STOPS, dayOneDestination, passportEntries, type TravelChoice } from "./DayOnePassport";
import type { GameSave } from "./GameState";

// Small etched landmarks use the same ink on the passport and on the final stamp.
const motifs = [
  '<path d="M3 25h34l-5 7H10z M9 24l2-8h19l2 8 M13 12h15 M16 12V6h6v6 M15 20h2m4 0h2m4 0h1 M5 35q4 2 8 0t8 0 8 0 7 0"/>',
  '<path d="M4 34V15h7v19M14 34V13h3V8h3V3m0 5h3v5h3v21m3 0V17h7v17M2 34h36M18 17v13m4-13v13M7 19v7m25-5v6"/>',
  '<path d="M5 9h30v25H5z M3 9l17-5 17 5M13 34V23a7 7 0 0 1 14 0v11M20 17v17M1 34h38 M9 13v17m22-17v17"/>',
  '<path d="M3 32h34M7 32V6h26v26M20 6v26M7 15h26M12 22h3m-3 4h3m10-4h3m-3 4h3"/>',
];

export function passportMark(i: number): string {
  return `<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${motifs[i]}</svg>`;
}

export function showDayOnePassport(root: HTMLElement, save: GameSave, resume: () => void, travel: (choice: TravelChoice) => void): void {
  const main = dayOneDestination(save, "main");
  const { here, collected, souvenirs } = passportEntries(save);
  const panel = document.createElement("dialog");
  panel.className = "whp-book";
  panel.setAttribute("aria-labelledby", "passport-title");
  panel.innerHTML = `<section class="whp-book__spread">
    <header>
      <img src="${ASSETS.mark}" alt=""/>
      <div><small>WORLD HEART PASSPORT　/　01</small><h2 id="passport-title">纽约 · 第一天</h2></div>
      <button type="button" aria-label="合上护照" data-close>×</button>
    </header>
    <ol class="whp-book__itinerary">${DAY_ONE_STOPS.map((stop, i) => `<li data-state="${i === here ? "here" : i < here ? "visited" : "ahead"}">
      <span>${passportMark(i)}</span><b>${stop.name}</b>
      <small>${i === here ? "你在这里" : i < here ? "已到访" : "第 " + (i + 1) + " 站"}</small></li>`).join("")}</ol>
    <div class="whp-book__leg">
      <div><small>下一站</small><strong>${main?.label ?? "自由探索"}</strong></div>
      ${main ? '<button type="button" data-main>前往主线　→</button>' : ""}
    </div>
    <div class="whp-book__souvenirs">
      <h3>旅途记忆 <small>已收录 ${collected} / ${souvenirs.length}</small></h3>
      ${souvenirs.map(entry => `<article>
        <div><strong>${entry.label}</strong><p>${entry.detail}</p></div>
        ${entry.status === "可前往" ? '<button type="button" data-memory>去看看　→</button>' :
          '<span class="' + (entry.status === "已收录" ? "is-stamped" : "") + '">' + entry.status + '</span>'}
      </article>`).join("")}
    </div>
    <footer><span>可选记忆不影响通关，离开本站后无法补录。</span><button type="button" data-resume>返回游戏</button></footer>
  </section>`;
  root.append(panel);
  const close = (choice?: TravelChoice) => {
    if (!panel.isConnected) return;
    panel.close();
    panel.remove();
    if (choice) travel(choice);
    else resume();
  };
  panel.querySelector("[data-close]")?.addEventListener("click", () => close());
  panel.querySelector("[data-resume]")?.addEventListener("click", () => close());
  panel.querySelector("[data-main]")?.addEventListener("click", () => close("main"));
  panel.querySelector("[data-memory]")?.addEventListener("click", () => close("memory"));
  panel.addEventListener("cancel", event => { event.preventDefault(); close(); });
  panel.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Escape" || event.key.toLowerCase() === "p") {
      event.preventDefault();
      close();
    }
  });
  panel.showModal();
}
