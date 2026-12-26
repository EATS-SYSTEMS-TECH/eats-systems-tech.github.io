// "More" opens the whole menu of Manager and Host on phones. Lists the rows
// that cannot be tapped, because another control of the page lies over them or
// they stay outside the menu. Each row is measured where scrolling to it ends.
export function unreachableMenuRows(menu) {
  return menu.evaluate(menu => {
    const problems = [];
    for (const row of menu.querySelectorAll("button, a")) {
      if (!row.getClientRects().length) continue;
      row.scrollIntoView({ block: "nearest", behavior: "instant" });
      const box = row.getBoundingClientRect();
      // The turned "×" is a diamond: the corners of its box are not part of it.
      const corners = row.matches(".wm-hide") ? [] : [[.05, .15], [.95, .15], [.05, .85], [.95, .85]];
      const cover = [[.5, .5], ...corners]
        .map(([x, y]) => document.elementFromPoint(box.left + box.width * x, box.top + box.height * y))
        .find(hit => !hit || !row.contains(hit));
      if (cover === undefined) continue;
      problems.push(`${row.textContent.trim() || row.getAttribute("aria-label")}: ${cover ? cover.id || cover.getAttribute("class") || cover.tagName : "off screen"}`);
    }
    return problems;
  });
}
