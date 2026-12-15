import { Platform } from 'react-native';

export interface CertificateExportData {
  academyTitle: string;
  academySubtitle: string;
  honorific: string;
  heading: string;
  conferralText: string;
  studentName: string;
  citationBody: string;
  subjectTitle: string;
  subjectBadge: string;
  evaluationNote: string;
  dateValue: string;
  dateLabel: string;
  registrationText: string;
  directorName: string;
  directorLabel: string;
  parentLabel: string;
  sealTopText?: string;
  sealBottomText?: string;
  isEnglish: boolean;
}

/** Word-wraps a string inside `maxWidth` and returns the resulting lines. */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === '')) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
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

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Generates a high-resolution A4-proportioned PNG certificate on web and triggers
 * an immediate browser file download. Returns true if download started.
 */
export function downloadCertificatePng(data: CertificateExportData): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return false;
  }

  const W = 1600;
  const H = 1131;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const serifFamily = data.isEnglish
    ? "'Cinzel', 'Playfair Display', Georgia, 'Times New Roman', serif"
    : "'Noto Sans Gujarati', 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif";
  const sansFamily = "'Noto Sans Gujarati', 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif";

  // 1. Warm ivory parchment backdrop
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, W, H);

  // 2. Triple antique gold borders
  ctx.strokeStyle = '#854D0E';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.strokeStyle = '#CA8A04';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 5;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  // Corner sparkles
  drawFourPointStar(ctx, 84, 84, 15, 5, '#D97706');
  drawFourPointStar(ctx, W - 84, 84, 15, 5, '#D97706');
  drawFourPointStar(ctx, 84, H - 84, 15, 5, '#D97706');
  drawFourPointStar(ctx, W - 84, H - 84, 15, 5, '#D97706');

  // 3. Top Academy Crest & Header
  ctx.save();
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, 130, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B45309';
  ctx.font = `700 32px ${sansFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', W / 2, 132);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1E293B';
  ctx.font = `700 22px ${sansFamily}`;
  ctx.fillText(data.academyTitle.toUpperCase(), W / 2, 198);

  ctx.fillStyle = '#64748B';
  ctx.font = `600 15px ${sansFamily}`;
  ctx.fillText(data.academySubtitle, W / 2, 224);

  // Ornate divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 220, 246);
  ctx.lineTo(W / 2 - 44, 246);
  ctx.moveTo(W / 2 + 44, 246);
  ctx.lineTo(W / 2 + 220, 246);
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  ctx.font = `700 18px ${sansFamily}`;
  ctx.fillText('❖ ✦ ❖', W / 2, 252);

  // 4. Honorific & Main Heading
  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 18px ${serifFamily}`;
  ctx.fillText(data.honorific.toUpperCase(), W / 2, 300);

  ctx.fillStyle = '#78350F';
  ctx.font = `700 44px ${serifFamily}`;
  ctx.fillText(data.heading.toUpperCase(), W / 2, 354);

  // 5. Conferral & Student Name
  ctx.fillStyle = '#64748B';
  ctx.font = `italic 600 20px ${serifFamily}`;
  ctx.fillText(data.conferralText, W / 2, 408);

  ctx.fillStyle = '#1E293B';
  ctx.font = `700 54px ${serifFamily}`;
  const displayName = data.studentName.trim() || 'Little Champion';
  ctx.fillText(displayName, W / 2, 478);

  // Name underline flourish
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 210, 504);
  ctx.lineTo(W / 2 - 42, 504);
  ctx.moveTo(W / 2 + 42, 504);
  ctx.lineTo(W / 2 + 210, 504);
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  ctx.font = `700 18px ${sansFamily}`;
  ctx.fillText('★ ✦ ★', W / 2, 510);

  // 6. Citation Body
  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${serifFamily}`;
  const citationLines = wrapCanvasText(ctx, data.citationBody, 1080);
  let yCursor = 556;
  citationLines.slice(0, 2).forEach((line) => {
    ctx.fillText(line, W / 2, yCursor);
    yCursor += 30;
  });

  // 7. Achievement Diploma Box
  ctx.font = `700 26px ${serifFamily}`;
  const subjectLines = wrapCanvasText(ctx, data.subjectTitle, 840).slice(0, 2);
  const boxHeight = subjectLines.length > 1 ? 124 : 98;
  const boxWidth = 960;
  const boxX = (W - boxWidth) / 2;
  const boxY = 620;

  ctx.save();
  drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 22);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FDE68A';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#92400E';
  ctx.font = `700 26px ${serifFamily}`;
  let subjectY = subjectLines.length > 1 ? boxY + 42 : boxY + 44;
  subjectLines.forEach((line) => {
    ctx.fillText(line, W / 2, subjectY);
    subjectY += 32;
  });

  ctx.fillStyle = '#B45309';
  ctx.font = `700 17px ${sansFamily}`;
  ctx.fillText(data.subjectBadge, W / 2, boxY + boxHeight - 20);

  // 8. Evaluation Note
  ctx.fillStyle = '#64748B';
  ctx.font = `italic 500 18px ${serifFamily}`;
  ctx.fillText(data.evaluationNote, W / 2, boxY + boxHeight + 42);

  // 9. Bottom Authentication Section (Date | Gold Seal | Signatures)
  const authTopY = 824;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(120, authTopY);
  ctx.lineTo(W - 120, authTopY);
  ctx.stroke();

  // Left: Date & Registration
  const leftX = 280;
  ctx.fillStyle = '#1E293B';
  ctx.font = `600 21px ${sansFamily}`;
  ctx.fillText(data.dateValue, leftX, 916);

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(leftX - 130, 932);
  ctx.lineTo(leftX + 130, 932);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `700 15px ${sansFamily}`;
  ctx.fillText(data.dateLabel.toUpperCase(), leftX, 956);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 14px ${sansFamily}`;
  ctx.fillText(data.registrationText, leftX, 984);

  // Center: Crimson Ribbons & Official Gold Seal
  const sealX = W / 2;
  const sealY = 932;

  ctx.save();
  ctx.translate(sealX - 18, sealY + 42);
  ctx.rotate(-0.24);
  ctx.fillStyle = '#991B1B';
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.fillRect(-12, 0, 24, 58);
  ctx.strokeRect(-12, 0, 24, 58);
  ctx.restore();

  ctx.save();
  ctx.translate(sealX + 18, sealY + 42);
  ctx.rotate(0.24);
  ctx.fillStyle = '#991B1B';
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.fillRect(-12, 0, 24, 58);
  ctx.strokeRect(-12, 0, 24, 58);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B45309';
  ctx.font = `700 12px ${sansFamily}`;
  ctx.fillText('★ ★ ★', sealX, sealY - 22);

  ctx.fillStyle = '#78350F';
  ctx.font = `700 22px ${sansFamily}`;
  ctx.fillText('🏅', sealX, sealY + 4);

  ctx.fillStyle = '#78350F';
  ctx.font = `700 11px ${sansFamily}`;
  ctx.fillText(data.sealTopText || 'OFFICIAL', sealX, sealY + 22);
  ctx.fillStyle = '#92400E';
  ctx.fillText(data.sealBottomText || 'GOLD SEAL', sealX, sealY + 36);
  ctx.restore();

  // Right: Signatures
  const rightX = W - 280;
  ctx.fillStyle = '#1E3A8A';
  ctx.font = `italic 700 23px ${serifFamily}`;
  ctx.fillText(data.directorName, rightX, 902);

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(rightX - 135, 916);
  ctx.lineTo(rightX + 135, 916);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `700 14px ${sansFamily}`;
  ctx.fillText(data.directorLabel.toUpperCase(), rightX, 940);

  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rightX - 135, 988);
  ctx.lineTo(rightX + 135, 988);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#64748B';
  ctx.font = `700 14px ${sansFamily}`;
  ctx.fillText(data.parentLabel.toUpperCase(), rightX, 1012);

  const safeSlug = displayName.replace(/[^a-zA-Z0-9\u0A80-\u0AFF\u0900-\u097F_-]+/g, '_').slice(0, 32) || 'Child';
  const fileName = `ClevoKids_Certificate_${safeSlug}.png`;

  const triggerLink = (href: string) => {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = href;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (canvas.toBlob) {
    canvas.toBlob((blob) => {
      if (!blob) {
        triggerLink(canvas.toDataURL('image/png'));
        return;
      }
      const url = URL.createObjectURL(blob);
      triggerLink(url);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
  } else {
    triggerLink(canvas.toDataURL('image/png'));
  }

  return true;
}
