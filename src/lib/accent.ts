// Accent colour handling: the whole UI reads --mint (and colours mixed from it in app.css).

let canvas: CanvasRenderingContext2D | undefined;
const context = () => (canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!);

/** Normalises any CSS colour to #rrggbb via the canvas parser. */
function toHex(color: string) {
  const ctx = context();
  ctx.fillStyle = "#000";
  ctx.fillStyle = color;
  return ctx.fillStyle as string;
}

export function applyAccent(color: string) {
  const hex = toHex(color);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const root = document.documentElement.style;
  root.setProperty("--mint", hex);
  // Icons on accent-filled buttons stay readable for dark custom colours.
  root.setProperty("--on-accent", luminance > 0.45 ? "#03140f" : "#ffffff");
}

/**
 * Most prominent vivid hue of a cover: brightened so it glows on the dark UI, darker so it stays readable on the light one.
 * Returns null for greyscale covers or when the image can't be read.
 */
export function coverColor(url: string, light = false): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // asset protocol sends CORS headers, so the canvas isn't tainted
    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        const ctx = context();
        const n = 32;
        ctx.clearRect(0, 0, n, n);
        ctx.drawImage(img, 0, 0, n, n);
        const d = ctx.getImageData(0, 0, n, n).data;
        const buckets = new Array(24).fill(0);
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
          const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
          if (c < 0.12 || max < 0.2) continue; // grey or near-black pixels say nothing about the hue
          const h = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
          buckets[Math.floor(h * 4) % 24] += c * max;
        }
        const best = buckets.indexOf(Math.max(...buckets));
        resolve(buckets[best] > 4 ? `hsl(${best * 15 + 7} ${light ? "75% 45%" : "85% 62%"})` : null);
      } catch {
        resolve(null);
      }
    };
    img.src = url;
  });
}
