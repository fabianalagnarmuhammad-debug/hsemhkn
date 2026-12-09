/**
 * Removes solid corner-connected backgrounds (white or uniform flat backdrop)
 * from uploaded logo images via offscreen Canvas and returns a crisp
 * transparent PNG data URL. Already-transparent PNGs are returned unchanged.
 */
export async function removeLogoBackground(dataUrl: string): Promise<string> {
  if (typeof window === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // If the corners are already transparent, keep original transparent PNG as-is
        const cornerIndices = [
          0,
          (w - 1) * 4,
          ((h - 1) * w) * 4,
          ((h - 1) * w + (w - 1)) * 4,
        ];
        const transparentCorners = cornerIndices.filter((idx) => data[idx + 3] < 20).length;
        if (transparentCorners >= 3) {
          resolve(dataUrl);
          return;
        }

        // Sample average corner background color
        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        let bgCount = 0;
        for (const idx of cornerIndices) {
          if (data[idx + 3] >= 200) {
            bgR += data[idx];
            bgG += data[idx + 1];
            bgB += data[idx + 2];
            bgCount += 1;
          }
        }
        if (bgCount === 0) {
          resolve(dataUrl);
          return;
        }
        bgR = Math.round(bgR / bgCount);
        bgG = Math.round(bgG / bgCount);
        bgB = Math.round(bgB / bgCount);

        const colorDist = (idx: number) => {
          const dr = data[idx] - bgR;
          const dg = data[idx + 1] - bgG;
          const db = data[idx + 2] - bgB;
          return Math.sqrt(dr * dr + dg * dg + db * db);
        };

        // Flood-fill from all 4 borders to remove background (plus inner holes if light white)
        const total = w * h;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let qHead = 0;
        let qTail = 0;

        const HARD_TOL = 28;
        const SOFT_TOL = 72;

        const tryEnqueue = (x: number, y: number) => {
          const p = y * w + x;
          if (visited[p]) return;
          if (colorDist(p * 4) <= HARD_TOL) {
            visited[p] = 1;
            queue[qTail++] = p;
          }
        };

        for (let x = 0; x < w; x++) {
          tryEnqueue(x, 0);
          tryEnqueue(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          tryEnqueue(0, y);
          tryEnqueue(w - 1, y);
        }

        while (qHead < qTail) {
          const p = queue[qHead++];
          const px = p % w;
          const py = (p - px) / w;
          data[p * 4 + 3] = 0;

          if (px > 0) tryEnqueue(px - 1, py);
          if (px + 1 < w) tryEnqueue(px + 1, py);
          if (py > 0) tryEnqueue(px, py - 1);
          if (py + 1 < h) tryEnqueue(px, py + 1);
        }

        // Also clear pure white enclosed counters (like inside letters a, d, o, p) if background is white
        const isWhiteBg = bgR > 235 && bgG > 235 && bgB > 235;
        if (isWhiteBg) {
          for (let p = 0; p < total; p++) {
            const idx = p * 4;
            const d = colorDist(idx);
            if (d <= 18) {
              data[idx + 3] = 0;
            } else if (d < SOFT_TOL) {
              const alphaRatio = (d - 18) / (SOFT_TOL - 18);
              const newAlpha = Math.round(data[idx + 3] * alphaRatio);
              data[idx + 3] = newAlpha;
              if (alphaRatio > 0.05) {
                data[idx] = Math.max(0, Math.min(255, Math.round(bgR - (bgR - data[idx]) / alphaRatio)));
                data[idx + 1] = Math.max(0, Math.min(255, Math.round(bgG - (bgG - data[idx + 1]) / alphaRatio)));
                data[idx + 2] = Math.max(0, Math.min(255, Math.round(bgB - (bgB - data[idx + 2]) / alphaRatio)));
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
