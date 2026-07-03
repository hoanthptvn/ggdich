import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const dirsToClean = [
  'dist-electron',
  'dist',
  'output-build',
  'release'
];

console.log('🧹 Bắt đầu dọn dẹp các thư mục build cũ...');

dirsToClean.forEach(dir => {
  const dirPath = path.join(rootDir, dir);
  if (fs.existsSync(dirPath)) {
    console.log(`Đang xóa ${dir}...`);
    fs.rmSync(dirPath, { recursive: true, force: true });
  }
});

console.log('✨ Đã dọn dẹp xong! Sẵn sàng cho Production Build.');
