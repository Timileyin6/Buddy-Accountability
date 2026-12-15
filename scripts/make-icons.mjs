// Draws the placeholder app icons: a #111111 square with a white "B" in Poppins 600.
// Run with: node scripts/make-icons.mjs   (needs internet for the Poppins font)
// Replace the output files when there is a real logo.
import { chromium } from "@playwright/test";

const outputs = [
  { file: "public/icon-192.png", size: 192 },
  { file: "public/icon-512.png", size: 512 }, // also used as the maskable icon
  { file: "app/apple-icon.png", size: 180 }, // iPhone "Add to Home Screen"
  { file: "app/icon.png", size: 48 }, // browser tab
];

const browser = await chromium.launch();
const page = await browser.newPage();

for (const { file, size } of outputs) {
  await page.setViewportSize({ width: size, height: size });
  // The letter stays well inside the centre 80% so phones can crop the icon to a circle.
  await page.setContent(`<!DOCTYPE html>
    <html><head>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600&display=block" rel="stylesheet">
      <style>
        html, body { margin: 0; }
        body {
          width: ${size}px; height: ${size}px; background: #111111;
          display: flex; align-items: center; justify-content: center;
          font-family: "Poppins", sans-serif; font-weight: 600;
          font-size: ${Math.round(size * 0.5)}px; line-height: 1; color: #FFFFFF;
        }
        span { transform: translateY(${Math.round(size * 0.02)}px); }
      </style>
    </head><body><span>B</span></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const ok = await page.evaluate(() => document.fonts.check('600 16px "Poppins"'));
  if (!ok) throw new Error("Poppins did not load; check your internet connection.");
  await page.screenshot({ path: file });
  console.log(`wrote ${file} (${size}x${size})`);
}

await browser.close();
