const gearOutline = Array.from({ length: 32 }, (_, i) => {
  const radius = [8, 10, 10, 8][i % 4];
  const angle = (i * 360 / 32 - 90) * Math.PI / 180;
  return `${i ? "L" : "M"}${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(" ") + "ZM9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0";
export function managerUiIcon(kind) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [key, value] of Object.entries({viewBox:"0 0 24 24",width:"24",height:"24",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"})) svg.setAttribute(key,value);
  const path = document.createElementNS(svg.namespaceURI,"path");
  path.setAttribute("d", {
    systems:"M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z",
    calendar:"M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2ZM7 2v5M17 2v5M3 10h18M7 14h3M14 14h3M7 17h3",
    capacity:"M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 16v-1a4 4 0 0 1 8 0v1M12 6a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5",
    history:"M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2",
    signal:"M5 8a11 11 0 0 1 14 0M8 11a6 6 0 0 1 8 0M11 14a2 2 0 0 1 2 0M12 18h.01",
    gate:"M4 21V5h4v16M8 6h13v4H8M12 6l-2 4M17 6l-2 4M21 6l-2 4M2 21h9",
    organizations:"M4 21V3h12v18M16 9h4v12M2 21h20M8 7h4M8 11h4M8 15h4",
    people:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87",
    settings:gearOutline,
    storage:"M4 3h16v18H4zM8 7h8M8 11h8M8 16h2m4 0h2",
    firmware:"M8 3h8v4h4v13H4V7h4zM12 16V8m-3 3 3-3 3 3",
    qr:"M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM19 15h2v6h-4v-2h-2v2h-2v-6",
    account:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8m7 8 2 2 4-4",
    app:"M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM10 18h4M9 6h6M9 10h6",
    export:"M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
    refresh:"M21 12a9 9 0 0 0-15.7-6L3 8M3 3v5h5M3 12a9 9 0 0 0 15.7 6L21 16M21 21v-5h-5",
    check:"m5 12 4 4L19 6",
    founder:"m2 5 5 4 5-6 5 6 5-4-3 12H5ZM5 21h14",
    admin:"m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6ZM8 12l3 3 5-6",
    viewer:"M2 12s4-8 10-8 10 8 10 8-4 8-10 8S2 12 2 12Zm7 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
    add:"M12 5v14M5 12h14",
    edit:"m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z",
    clock:"M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
    inbox:"M3 5h18v14H3zM3 6l9 7 9-7",
    list:"M4 6h.01M4 12h.01M4 18h.01M8 6h12M8 12h12M8 18h12",
    more:"M3 6h18M3 12h18M3 18h18",
    grip:"M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01",
    arrow:"M4 12h16m-6-6 6 6-6 6",
    info:"M12 11v5m0-9v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
    play:"M10 8v8l6-4zM22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
    remove:"M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
    search:"M21 21l-5-5M10.5 3a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15",
    next:"m9 5 7 7-7 7",
    chevron:"m5 9 7 7 7-7",
    remote:"M9 2h6a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3M12 6a2 2 0 1 1 0 4 2 2 0 1 1 0-4M12 14a2 2 0 1 1 0 4 2 2 0 1 1 0-4",
    previous:"m15 5-7 7 7 7",
    key:"M15.5 7.5a3.5 3.5 0 1 1-1 2.45L4 20.5V17h2.5v-2.5H9l2.05-2.05A3.5 3.5 0 0 1 15.5 7.5ZM16.5 9.5h.01",
    warning:"M12 3 2 20h20L12 3ZM12 10v4M12 17h.01",
  }[kind] ?? "M4 12h16");
  svg.append(path);
  return svg;
}
