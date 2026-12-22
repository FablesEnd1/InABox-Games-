// Settings -> Credits: who made the open-source games on the site, and their licenses.
// The license texts in /licenses/ are exact copies of the ones that come with each game.
(function () {
  const box = document.getElementById("settings-credits");
  if (!box) return;
  const gh = "https://github.com/";
  // [game, made by, license, where it comes from, license text, note]
  const GAMES = [
    ["2048", "Gabriele Cirulli", "MIT", gh + "gabrielecirulli/2048", "/licenses/2048.txt"],
    ["Astray", "wwwtyro", "Unlicense (public domain)", gh + "wwwtyro/Astray", "/licenses/astray.txt"],
    ["Black Hole Square", "Quinten Clause", "MIT", gh + "Quinten/black-hole-square", "/licenses/black-hole-square.txt"],
    ["Chess", "Computer player: Stockfish.js by Chess.com, based on Stockfish by T. Romstad, M. Costalba, J. Kiiski, G. Linscott and others. Pieces: cburnett", "GPL 3", gh + "nmrugg/stockfish.js", "/offline/under-50-mb/chess/STOCKFISH-LICENSE.txt"],
    ["Chess rules (chess.js)", "Jeff Hlywa", "BSD 2-Clause", gh + "jhlywa/chess.js", "/offline/under-50-mb/chess/CHESSJS-LICENSE.txt"],
    ["Chrome Dino", "The Chromium Authors", "BSD 3-Clause", "https://source.chromium.org/chromium", "/licenses/chrome-dino.txt"],
    ["HexGL", "Thibaut Despoulain", "MIT", gh + "BKcore/HexGL", "/licenses/hexgl.txt"],
    ["Hextris", "Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang", "GPL 3", gh + "Hextris/hextris", "/licenses/hextris.txt"],
    ["Island Not Found", "Ben Clark and Salvatore Previti", "MIT", gh + "SalvatorePreviti/js13k-2020", "/licenses/island-not-found.txt"],
    ["Mahjong Solitaire", "ffalt", "MIT", gh + "ffalt/mah", "/licenses/mahjong-solitaire.txt"],
    ["N-Gon", "landgreen", "GPL 3", gh + "landgreen/n-gon", "/licenses/n-gon.txt"],
    ["Operation Ironhold", "StarKnightt", "MIT", gh + "StarKnightt/operation-ironhold", "/licenses/operation-ironhold.txt"],
    ["Particle Clicker", "Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro", "MIT", gh + "particle-clicker/particle-clicker", "/licenses/particle-clicker.txt"],
    ["Radius Raid", "Jack Rugile", "MIT", gh + "jackrugile/radius-raid-js13k", "/licenses/radius-raid.txt"],
    ["Regolith Moon Rover", "winch", "MIT", gh + "winchxyz/moon-rover", "/licenses/regolith-moon-rover.txt"],
    ["Retro Flight Sim", "Ruben Moreno Montoliu", "MIT", gh + "ruben3d/retroflightsim", "/licenses/retro-flight-sim.txt"],
    ["Server Survival", "Kostyantyn Pshenychnyy", "MIT", gh + "pshenok/server-survival", "/licenses/server-survival.txt"],
    ["Sketchbook 0.4", "swift502", "MIT", gh + "swift502/Sketchbook", "/licenses/sketchbook.txt"],
    ["Spelunky", "Derek Yu (Mossmouth)", "Spelunky User License", "https://spelunkyworld.com/original.html", "", "Free to share and change, but never to sell."],
    ["Stolen Sword", "Ian Chiao", "MIT", gh + "chiaogu/stolen-sword", "/licenses/stolen-sword.txt"],
    ["Summer Cycle", "Prasenjit (StarKnightt)", "MIT", gh + "StarKnightt/summer-cycle", "/licenses/summer-cycle.txt"],
    ["Trimps", "Zach Hood (GreenSatellite)", "GPL", gh + "Trimps/Trimps.github.io", "/licenses/trimps.txt"],
    ["Untrusted", "Alex Nisnevich and Greg Shuflin", "CC BY-NC-SA 3.0", gh + "AlexNisnevich/untrusted", "https://creativecommons.org/licenses/by-nc-sa/3.0/", "Free to share and change, but not to make money from."]
  ];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const link = (text, href) => { const a = el("a", "", text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; };

  box.append(el("p", "", "These games are open source or free to share. Thank you to the people who made them. Some have small changes so they run, save and work offline here."));
  const list = el("ul", "credits-list");
  GAMES.forEach(([game, by, license, source, text, note]) => {
    const li = el("li"), row = el("div", "credits-links");
    li.append(el("strong", "", game), el("span", "", by), el("span", "", license + (note ? ". " + note : "")));
    const src = link(/github/.test(source) ? "Source code" : "Website", source);
    src.setAttribute("aria-label", src.textContent + " for " + game); row.append(src);
    if (/^https:/.test(text)) { const a = link("Read the license", text); a.setAttribute("aria-label", "Read the license for " + game); row.append(a); }
    li.append(row);
    if (text && !/^https:/.test(text)) {
      // The text is loaded the first time it's opened, and shown here so it also works offline.
      const more = el("details"), sum = el("summary", "", "Read the license"), pre = el("pre", "", "Loading…");
      sum.setAttribute("aria-label", "Read the license for " + game); pre.tabIndex = 0;
      more.append(sum, pre); li.append(more);
      let loaded = false;
      more.addEventListener("toggle", async () => {
        if (!more.open || loaded) return;
        loaded = true;
        try { const r = await fetch(text); if (!r.ok) throw 0; pre.textContent = await r.text(); }
        catch (_) { loaded = false; pre.textContent = "The license couldn't be loaded. Close this and open it again to retry."; }
      });
    }
    list.append(li);
  });
  box.append(list);
  const rest = el("p", "", "Site design pass after ");
  rest.append(link("unslop", "https://github.com/heydamir/unslop"), " by Damir Sokolovsky (CC BY 4.0). Fonts: Bricolage Grotesque and Inter (SIL Open Font License). All other games and their names belong to their own makers.");
  box.append(rest);
})();
