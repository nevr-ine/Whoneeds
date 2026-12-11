const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'examples', 'data');
const destination = path.join(root, 'data');
const files = ['cases.json', 'campaigns.json', 'stats.json'];

fs.mkdirSync(destination, { recursive: true });

const copied = [];
for (const file of files) {
  try {
    fs.copyFileSync(path.join(source, file), path.join(destination, file), fs.constants.COPYFILE_EXCL);
    copied.push(file);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

if (copied.length) {
  console.log('Đã thêm dữ liệu mẫu vào data/: ' + copied.join(', '));
} else {
  console.log('Các tệp dữ liệu đã tồn tại. Không cần nạp thêm dữ liệu mẫu.');
}
