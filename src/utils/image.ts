/**
 * Redimensiona e comprime uma imagem (data URL) para JPEG.
 * Mantém os registros leves no banco e abaixo do limite de 6MB das Netlify Functions.
 */
export const compressImage = (dataUrl: string, maxDim: number, quality = 0.8): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas indisponível'));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Imagem inválida'));
    img.src = dataUrl;
  });

/** Tamanho aproximado em bytes de um data URL base64 */
export const dataUrlSize = (dataUrl: string): number => Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);

export const PHOTO_MAX_DIM = 480;
export const CONTRACT_MAX_DIM = 1800;
/** Arquivos (PDF/DOC) acima disso estouram o limite de requisição das functions */
export const CONTRACT_MAX_BYTES = 4 * 1024 * 1024;
