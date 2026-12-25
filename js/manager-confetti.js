const colors = ["#146bff", "#6ea8ff", "#0a3f9e", "#ffc53d", "#2fbf8a", "#ff8fa3"];

/** One short burst inside its container. Nothing moves when motion is reduced. */
export function managerConfetti(container) {
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("a11y-reduced-motion")
  )
    return;
  const { width, height } = container.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context || !width || !height) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.className = "manager-confetti";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  container.append(canvas);
  // Two bursts from the lower corners meet above the message.
  const pieces = Array.from({ length: width < 600 ? 90 : 150 }, (_, index) => {
    const left = index % 2 === 0;
    const angle = (55 + Math.random() * 30) * (Math.PI / 180);
    const speed = Math.sqrt(height) * (28 + Math.random() * 22);
    return {
      x: left ? 0 : width,
      y: height * 0.8,
      vx: Math.cos(angle) * speed * (left ? 1 : -1) * Math.min(1.6, Math.max(0.6, width / height)),
      vy: -Math.sin(angle) * speed,
      size: 6 + Math.random() * 6,
      turn: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 12,
      round: Math.random() < 0.25,
      color: colors[index % colors.length],
    };
  });
  const duration = 2800;
  let started, previous;
  const frame = (now) => {
    started ??= previous ??= now;
    const elapsed = now - started;
    const step = Math.min(0.04, (now - previous) / 1000);
    previous = now;
    if (elapsed > duration || !canvas.isConnected) return canvas.remove();
    context.clearRect(0, 0, width, height);
    context.globalAlpha = Math.min(1, (duration - elapsed) / 700);
    for (const piece of pieces) {
      piece.vy += height * 1.5 * step;
      piece.vx *= 1 - 0.9 * step;
      piece.x += piece.vx * step;
      piece.y += piece.vy * step;
      piece.turn += piece.spin * step;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.turn);
      context.scale(1, Math.abs(Math.cos(piece.turn * 1.4)) * 0.8 + 0.2);
      context.fillStyle = piece.color;
      if (piece.round) {
        context.beginPath();
        context.arc(0, 0, piece.size / 2, 0, Math.PI * 2);
        context.fill();
      } else context.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size / 1.5);
      context.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
