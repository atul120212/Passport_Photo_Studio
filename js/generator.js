/**
 * generator.js — Passport Photo Sheet Generator
 * Handles all canvas drawing and A4 layout logic.
 */

'use strict';

const Generator = (() => {

  // A4 dimensions in mm
  const A4_W_MM = 210;
  const A4_H_MM = 297;
  const MARGIN_MM = 10;

  /**
   * Convert mm to pixels at a given DPI
   */
  function mmToPx(mm, dpi) {
    return Math.round((mm / 25.4) * dpi);
  }

  /**
   * Calculate grid layout for given photo size, count, gap, and DPI.
   * Returns { cols, rows, photoPxW, photoPxH, gapPx, startX, startY, canvasW, canvasH }
   */
  function calcLayout(photoWmm, photoHmm, count, gapMM, dpi) {
    const canvasW = mmToPx(A4_W_MM, dpi);
    const canvasH = mmToPx(A4_H_MM, dpi);
    const marginPx = mmToPx(MARGIN_MM, dpi);
    const photoPxW = mmToPx(photoWmm, dpi);
    const photoPxH = mmToPx(photoHmm, dpi);
    const gapPx = mmToPx(gapMM, dpi);

    const usableW = canvasW - 2 * marginPx;
    const usableH = canvasH - 2 * marginPx;

    const cols = Math.max(1, Math.floor((usableW + gapPx) / (photoPxW + gapPx)));
    const rowsNeeded = Math.ceil(count / cols);

    const totalGridW = cols * photoPxW + (cols - 1) * gapPx;
    const totalGridH = rowsNeeded * photoPxH + (rowsNeeded - 1) * gapPx;

    const startX = marginPx;
    const startY = marginPx;

    return { cols, rows: rowsNeeded, photoPxW, photoPxH, gapPx, startX, startY, canvasW, canvasH, marginPx };
  }

  /**
   * Draw a single photo onto the canvas at position (x, y) with given dimensions.
   * Performs center-crop to fit the passport aspect ratio.
   */
  function drawPhoto(ctx, img, x, y, w, h, bgColor, edits) {
    // Background fill
    ctx.fillStyle = bgColor;
    ctx.fillRect(x, y, w, h);

    if (edits) {
      ctx.filter = `brightness(${edits.brightness}%) contrast(${edits.contrast}%) saturate(${edits.saturation}%)`;
    }

    // Center-crop the image to fit
    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = w / h;
    let sx, sy, sw, sh;

    if (srcRatio > dstRatio) {
      sh = img.naturalHeight;
      sw = sh * dstRatio;
      sx = (img.naturalWidth - sw) / 2;
      sy = 0;
    } else {
      sw = img.naturalWidth;
      sh = sw / dstRatio;
      sx = 0;
      sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.filter = 'none';

    // Subtle border
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.restore();
  }

  /**
   * Draw dashed cut guide lines between photos.
   */
  function drawCutGuides(ctx, layout, count) {
    const { cols, rows, photoPxW, photoPxH, gapPx, startX, startY } = layout;

    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.lineWidth = 0.75;
    ctx.setLineDash([4, 4]);

    let placed = 0;
    for (let r = 0; r < rows && placed < count; r++) {
      for (let c = 0; c < cols && placed < count; c++) {
        const x = startX + c * (photoPxW + gapPx);
        const y = startY + r * (photoPxH + gapPx);

        // Vertical guide (right of photo, in middle of gap)
        if (c < cols - 1 && placed + 1 < count) {
          const gx = x + photoPxW + gapPx / 2;
          ctx.beginPath();
          ctx.moveTo(gx, y - 4);
          ctx.lineTo(gx, y + photoPxH + 4);
          ctx.stroke();
        }

        // Horizontal guide (below photo, in middle of gap)
        if (r < rows - 1) {
          const gy = y + photoPxH + gapPx / 2;
          ctx.beginPath();
          ctx.moveTo(x - 4, gy);
          ctx.lineTo(x + photoPxW + 4, gy);
          ctx.stroke();
        }

        placed++;
      }
    }

    ctx.restore();
  }

  /**
   * Draw corner crop marks instead of full dashed lines (alternative style).
   */
  function drawCropMarks(ctx, x, y, w, h, tickLen) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 0.5;
    const t = tickLen;
    const corners = [
      // top-left
      [[x - t, y], [x, y], [x, y - t]],
      // top-right
      [[x + w + t, y], [x + w, y], [x + w, y - t]],
      // bottom-left
      [[x - t, y + h], [x, y + h], [x, y + h + t]],
      // bottom-right
      [[x + w + t, y + h], [x + w, y + h], [x + w, y + h + t]],
    ];
    corners.forEach(lines => {
      lines.forEach(([x1, y1], i) => {
        if (i === 0) { ctx.beginPath(); ctx.moveTo(x1, y1); }
        else ctx.lineTo(x1, y1);
      });
      ctx.stroke();
    });
    ctx.restore();
  }

  /**
   * Draw footer text at bottom of A4.
   */
  function drawFooter(ctx, canvasW, canvasH, dpi, photoWmm, photoHmm, count) {
    const fontSize = Math.round(mmToPx(2.5, dpi));
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.font = `${fontSize}px 'DM Sans', Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      `${photoWmm}×${photoHmm}mm · ${count} photos · ${dpi}dpi · A4 · photosheet.app`,
      canvasW / 2,
      canvasH - mmToPx(3, dpi)
    );
    ctx.restore();
  }

  /**
   * Main generate function.
   * @param {HTMLImageElement} img
   * @param {HTMLCanvasElement} canvas
   * @param {Object} opts
   */
  function generate(img, canvas, opts) {
    const {
      photoWmm,
      photoHmm,
      count,
      gapMM,
      dpi,
      bgColor,
      edits
    } = opts;

    const layout = calcLayout(photoWmm, photoHmm, count, gapMM, dpi);
    const { cols, rows, photoPxW, photoPxH, gapPx, startX, startY, canvasW, canvasH } = layout;

    canvas.width = canvasW;
    canvas.height = canvasH;

    const ctx = canvas.getContext('2d');

    // White A4 background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Draw photos
    let placed = 0;
    for (let r = 0; r < rows && placed < count; r++) {
      for (let c = 0; c < cols && placed < count; c++) {
        const x = startX + c * (photoPxW + gapPx);
        const y = startY + r * (photoPxH + gapPx);
        drawPhoto(ctx, img, x, y, photoPxW, photoPxH, bgColor, edits);

        // Crop marks on each photo corner
        if (gapMM >= 8) {
          drawCropMarks(ctx, x, y, photoPxW, photoPxH, mmToPx(2, dpi));
        }

        placed++;
      }
    }

    // Cut guides (dashed lines)
    if (gapMM >= 5) {
      drawCutGuides(ctx, layout, count);
    }

    // Footer
    drawFooter(ctx, canvasW, canvasH, dpi, photoWmm, photoHmm, count);

    return { cols, rows, placed };
  }

  /**
   * Calculate how many photos fit on one A4 page.
   */
  function calcMaxFit(photoWmm, photoHmm, gapMM, dpi) {
    const layout = calcLayout(photoWmm, photoHmm, 100, gapMM, dpi);
    const { cols, rows, photoPxH, gapPx, startY, canvasH, marginPx } = layout;
    const maxRows = Math.floor((canvasH - startY - marginPx + gapPx) / (photoPxH + gapPx));
    return cols * Math.max(1, maxRows);
  }

  return { generate, calcLayout, calcMaxFit };

})();
