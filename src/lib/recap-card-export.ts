import type { HallOfFameData, LifeProofData, StreakInfo } from "@/components/analytics/types";

export function downloadRecapPosterPng({
  lifeProof,
  streak,
  hallOfFame,
  rangeLabel,
}: {
  lifeProof: LifeProofData;
  streak: StreakInfo;
  hallOfFame: HallOfFameData;
  rangeLabel: string;
}) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Graph-paper cream background
  ctx.fillStyle = "#F7F6EE";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(35, 39, 33, 0.06)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Main card shadow & surface
  const pad = 72;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  ctx.fillStyle = "#232721";
  roundRect(ctx, pad + 10, pad + 12, cardW, cardH, 36);
  ctx.fill();

  ctx.fillStyle = "#FFFDF9";
  ctx.strokeStyle = "#232721";
  ctx.lineWidth = 4;
  roundRect(ctx, pad, pad, cardW, cardH, 36);
  ctx.fill();
  ctx.stroke();

  // Top Pill: YOUR CURRENT ERA
  ctx.fillStyle = "#F4CE65";
  roundRect(ctx, pad + 56, pad + 64, 260, 46, 23);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#232721";
  ctx.font = "700 18px Inter, system-ui, sans-serif";
  ctx.fillText("YOUR CURRENT ERA", pad + 82, pad + 94);

  ctx.fillStyle = "#6B675E";
  ctx.font = "600 22px Inter, system-ui, sans-serif";
  ctx.fillText(rangeLabel.toUpperCase(), W - pad - 210, pad + 94);

  // Era Title
  ctx.fillStyle = "#232721";
  ctx.font = "700 66px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(lifeProof.era_title, pad + 56, pad + 190);

  ctx.fillStyle = "#6B675E";
  ctx.font = "500 28px Inter, system-ui, sans-serif";
  ctx.fillText(lifeProof.era_subtitle.slice(0, 56), pad + 56, pad + 240);

  // Hero Book Pages Stat
  ctx.fillStyle = "#EAF3E3";
  roundRect(ctx, pad + 56, pad + 295, cardW - 112, 230, 24);
  ctx.fill();
  ctx.strokeStyle = "#232721";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#2D533E";
  ctx.font = "800 92px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(lifeProof.total_words.toLocaleString(), pad + 96, pad + 405);

  ctx.fillStyle = "#232721";
  ctx.font = "600 30px Inter, system-ui, sans-serif";
  ctx.fillText(
    lifeProof.book_pages > 0
      ? `words written — a ${lifeProof.book_pages}-page book about your life`
      : `${lifeProof.days_captured} days captured in your private journal`,
    pad + 96,
    pad + 470
  );

  // 4-Box Proof Grid (2x2)
  const stats = [
    { label: "CURRENT STREAK", value: `${streak.current_streak} days`, bg: "#FDEBC8" },
    { label: "HABITS CRUSHED", value: `${lifeProof.habits_crushed}`, bg: "#E7F0FA" },
    { label: "PHOTO MEMORIES", value: `${lifeProof.photos_preserved}`, bg: "#FCE8EE" },
    {
      label: "BEST DAY EVER",
      value: hallOfFame.best_day ? `${hallOfFame.best_day.day_score}/10` : "—",
      bg: "#FBF3D6",
    },
  ];

  const boxW = (cardW - 112 - 28) / 2;
  const boxH = 190;
  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = pad + 56 + col * (boxW + 28);
    const by = pad + 565 + row * (boxH + 28);

    ctx.fillStyle = st.bg;
    roundRect(ctx, bx, by, boxW, boxH, 22);
    ctx.fill();
    ctx.strokeStyle = "#232721";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#6B675E";
    ctx.font = "700 20px Inter, system-ui, sans-serif";
    ctx.fillText(st.label, bx + 28, by + 56);

    ctx.fillStyle = "#232721";
    ctx.font = "800 58px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(st.value, bx + 28, by + 138);
  });

  // Footer Brand
  ctx.fillStyle = "#232721";
  ctx.font = "700 28px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("Selflog · Private Life Book", pad + 56, H - pad - 56);

  const link = document.createElement("a");
  link.download = "selflog-recap.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
