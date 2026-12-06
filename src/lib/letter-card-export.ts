export interface WeeklyLetterExportData {
  weekStartDate: string;
  weekRangeLabel: string;
  headline: string;
  narrativeBody: string;
  energyPattern: string | null;
  pagesWrittenCount: number;
  tasksCompletedCount: number;
  isNightMode: boolean;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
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
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function downloadWeeklyLetterPng(data: WeeklyLetterExportData) {
  const width = 960;
  const height = 1120;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const palette = data.isNightMode
    ? {
        band: "#191B17",
        sheet: "#141512",
        card: "#1C1E1A",
        ink: "#ECECE3",
        muted: "#9B9F93",
        border: "#3A4036",
        accent: "#D9B754",
        pillBg: "#232B21",
      }
    : {
        band: "#F1F0E6",
        sheet: "#F7F6EE",
        card: "#FFFDF9",
        ink: "#232721",
        muted: "#6B7065",
        border: "#232721",
        accent: "#F4CE65",
        pillBg: "#A8C98E",
      };

  // Outer header band
  ctx.fillStyle = palette.band;
  ctx.fillRect(0, 0, width, height);

  // Lifted sheet
  ctx.fillStyle = palette.sheet;
  roundRect(ctx, 0, 110, width, height - 110, 36);
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top header text inside band
  ctx.fillStyle = palette.ink;
  ctx.font = "700 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("SUNDAY LIFE LETTER", 64, 68);

  ctx.fillStyle = palette.muted;
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  const rangeWidth = ctx.measureText(data.weekRangeLabel).width;
  ctx.fillText(data.weekRangeLabel, width - 64 - rangeWidth, 68);

  // Main letter card
  const cardX = 64;
  const cardY = 164;
  const cardW = width - 128;
  const cardH = height - 260;

  ctx.fillStyle = palette.card;
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Headline
  ctx.fillStyle = palette.ink;
  ctx.font = "400 46px Georgia, serif";
  const headlineLines = wrapLines(ctx, data.headline, cardW - 96);
  let y = cardY + 92;
  for (const line of headlineLines.slice(0, 3)) {
    ctx.fillText(line, cardX + 48, y);
    y += 56;
  }

  // Narrative body
  y += 24;
  ctx.fillStyle = palette.ink;
  ctx.font = "400 23px system-ui, -apple-system, sans-serif";
  const bodyLines = wrapLines(ctx, data.narrativeBody, cardW - 96);
  for (const line of bodyLines.slice(0, 12)) {
    ctx.fillText(line, cardX + 48, y);
    y += 36;
  }

  // Energy pattern box
  if (data.energyPattern) {
    const boxY = Math.max(y + 24, cardY + cardH - 220);
    ctx.fillStyle = palette.pillBg;
    roundRect(ctx, cardX + 48, boxY, cardW - 96, 108, 18);
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = "600 15px system-ui, -apple-system, sans-serif";
    ctx.fillText("ENERGY PATTERN", cardX + 72, boxY + 34);

    ctx.font = "400 19px system-ui, -apple-system, sans-serif";
    const patternLines = wrapLines(ctx, data.energyPattern, cardW - 144);
    let py = boxY + 66;
    for (const pl of patternLines.slice(0, 2)) {
      ctx.fillText(pl, cardX + 72, py);
      py += 26;
    }
  }

  // Stats strip inside card bottom
  ctx.fillStyle = palette.muted;
  ctx.font = "600 17px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${data.pagesWrittenCount} Pages Written   •   ${data.tasksCompletedCount} Tasks Closed`,
    cardX + 48,
    cardY + cardH - 38
  );

  // Footer watermark
  ctx.fillStyle = palette.muted;
  ctx.font = "600 18px Georgia, serif";
  ctx.fillText("Selflog • Weekly Review", 64, height - 42);

  const link = document.createElement("a");
  link.download = `selflog-weekly-letter-${data.weekStartDate}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
