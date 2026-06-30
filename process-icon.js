import { Jimp } from 'jimp';
import pngToIco from 'png-to-ico';
import fs from 'fs';
import path from 'path';

async function processImage() {
  const inputPath = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\8084ee1c-f496-49bf-9a07-0d8d1a9f3e09\\w_logo_1782800696511.png';
  const pngPath = path.join(process.cwd(), 'public', 'icon.png');
  const icoPath = path.join(process.cwd(), 'public', 'icon.ico');

  try {
    const image = await Jimp.read(inputPath);
    const width = image.bitmap.width;
    const height = image.bitmap.height;
    
    // Get the background color from the top-left corner
    const bgR = image.bitmap.data[0];
    const bgG = image.bitmap.data[1];
    const bgB = image.bitmap.data[2];
    
    // Helper to calculate color distance
    const colorDistance = (r1, g1, b1, r2, g2, b2) => {
      return Math.sqrt(Math.pow(r1 - r2, 2) + Math.pow(g1 - g2, 2) + Math.pow(b1 - b2, 2));
    };

    // Threshold for background similarity
    const THRESHOLD = 60;
    
    // Queue for flood fill
    const queue = [];
    const visited = new Uint8Array(width * height);
    
    // Start flood fill from the 4 corners
    const startPoints = [
      {x: 0, y: 0},
      {x: width - 1, y: 0},
      {x: 0, y: height - 1},
      {x: width - 1, y: height - 1}
    ];
    
    for (const pt of startPoints) {
      queue.push(pt);
      visited[pt.y * width + pt.x] = 1;
    }
    
    let head = 0;
    while (head < queue.length) {
      const {x, y} = queue[head++];
      
      const idx = (y * width + x) * 4;
      const r = image.bitmap.data[idx];
      const g = image.bitmap.data[idx + 1];
      const b = image.bitmap.data[idx + 2];
      
      const dist = colorDistance(r, g, b, bgR, bgG, bgB);
      
      if (dist < THRESHOLD) {
        // Smooth alpha based on distance for anti-aliasing
        let alpha = 0;
        if (dist > THRESHOLD - 15) {
            alpha = Math.floor(((dist - (THRESHOLD - 15)) / 15) * 255);
        }
        image.bitmap.data[idx + 3] = alpha;
        
        // Add neighbors
        const neighbors = [
          {nx: x + 1, ny: y},
          {nx: x - 1, ny: y},
          {nx: x, ny: y + 1},
          {nx: x, ny: y - 1}
        ];
        
        for (const n of neighbors) {
          if (n.nx >= 0 && n.nx < width && n.ny >= 0 && n.ny < height) {
            const vIdx = n.ny * width + n.nx;
            if (!visited[vIdx]) {
              visited[vIdx] = 1;
              queue.push({x: n.nx, y: n.ny});
            }
          }
        }
      }
    }
    
    // Resize to 256x256 for icon
    image.resize({ w: 256, h: 256 });
    
    await image.write(pngPath);
    console.log('Saved transparent PNG to', pngPath);
    
    const buf = await pngToIco(pngPath);
    fs.writeFileSync(icoPath, buf);
    console.log('Saved ICO to', icoPath);
  } catch (err) {
    console.error('Error processing image:', err);
  }
}

processImage();
