import { Jimp, loadFont } from 'jimp';

import pngToIco from 'png-to-ico';
import fs from 'fs';
import path from 'path';

async function createSimpleIcon() {
  const pngPath = path.join(process.cwd(), 'public', 'icon.png');
  const icoPath = path.join(process.cwd(), 'public', 'icon.ico');

  try {
    // Create a new 256x256 transparent image
    const image = new Jimp({ width: 256, height: 256, color: 0x00000000 });
    
    // Draw a "W"
    // Since Jimp's font loading in v1 is different, let's draw a simple W manually using thick lines
    // A 'W' consists of 4 diagonal lines
    const color = 0x2563EBFF; // #2563eb with full alpha
    const thickness = 24;
    
    // Helper to draw a filled circle for rounded line caps and thick lines
    function drawLine(x0, y0, x1, y1) {
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = (x0 < x1) ? 1 : -1;
      const sy = (y0 < y1) ? 1 : -1;
      let err = dx - dy;
      
      let cx = x0;
      let cy = y0;
      
      while (true) {
        // Draw a circle around cx, cy
        for (let ix = -thickness; ix <= thickness; ix++) {
          for (let iy = -thickness; iy <= thickness; iy++) {
            if (ix*ix + iy*iy <= thickness*thickness) {
              const px = cx + ix;
              const py = cy + iy;
              if (px >= 0 && px < 256 && py >= 0 && py < 256) {
                // Anti-aliasing for the circle edges
                const dist = Math.sqrt(ix*ix + iy*iy);
                if (dist < thickness - 1) {
                   image.setPixelColor(color, px, py);
                } else {
                   const alpha = Math.max(0, 255 - (dist - (thickness - 1)) * 255);
                   const existing = image.getPixelColor(px, py);
                   // Simple blend
                   if ((existing & 0xFF) < alpha) {
                     const blended = (0x2563EB00 | Math.floor(alpha));
                     image.setPixelColor(blended, px, py);
                   }
                }
              }
            }
          }
        }
        
        if ((cx === x1) && (cy === y1)) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; cx += sx; }
        if (e2 < dx) { err += dx; cy += sy; }
      }
    }

    // Draw the 4 strokes of a W
    // Top Left to Bottom Mid-Left
    drawLine(40, 60, 95, 200);
    // Bottom Mid-Left to Center Peak
    drawLine(95, 200, 128, 110);
    // Center Peak to Bottom Mid-Right
    drawLine(128, 110, 161, 200);
    // Bottom Mid-Right to Top Right
    drawLine(161, 200, 216, 60);

    // Write PNG
    await image.write(pngPath);
    console.log('Saved simple W PNG to', pngPath);
    
    // Write ICO
    const buf = await pngToIco(pngPath);
    fs.writeFileSync(icoPath, buf);
    console.log('Saved simple W ICO to', icoPath);

  } catch (err) {
    console.error('Error generating simple icon:', err);
  }
}

createSimpleIcon();
