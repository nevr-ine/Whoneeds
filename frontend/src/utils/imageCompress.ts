import { ProofImage } from '../types';

export async function compressImageFiles(files: FileList, maxFiles = 3): Promise<ProofImage[]> {
  const selected = Array.from(files).slice(0, maxFiles);
  const results: ProofImage[] = [];

  for (const file of selected) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => resolve('');
        img.src = String(reader.result || '');
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });

    results.push({ name: file.name, dataUrl });
  }
  return results;
}

export const FALLBACK_CASE_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#ecfdf5"/>
      <circle cx="120" cy="64" r="22" fill="#059669" opacity="0.2"/>
      <path d="M120 54c-5.5 0-10 4.5-10 10s4.5 10 10 10 10-4.5 10-10-4.5-10-10-10zm0 26c-13.3 0-24 6.7-24 15v5h48v-5c0-8.3-10.7-15-24-15z" fill="#059669"/>
      <text x="120" y="132" text-anchor="middle" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="#047857">WhoNeed? · Báo chính thống</text>
    </svg>`
  );
