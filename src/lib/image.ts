const MAX_SIDE = 1280;
const MAX_BYTES = 4.5 * 1024 * 1024;
const MAX_INPUT_BYTES = 20 * 1024 * 1024;

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Reduce y recomprime la foto en el navegador (WebP, o JPEG si no hay soporte).
 * Además de ahorrar datos, elimina los metadatos EXIF (ubicación GPS de la foto).
 */
export async function prepareImage(file: File, maxSide: number = MAX_SIDE): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen.');
  if (file.size > MAX_INPUT_BYTES) throw new Error('La imagen es demasiado pesada (máximo 20 MB).');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('No pudimos leer esa imagen. Probá con un JPG o PNG.');
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no puede procesar imágenes.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.82, 0.7, 0.55]) {
    let blob = await toBlob(canvas, 'image/webp', quality);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality + 0.03);
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error('No pudimos reducir la imagen lo suficiente. Probá con otra.');
}
