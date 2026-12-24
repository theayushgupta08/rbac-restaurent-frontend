const SIZE = 720;

/** Crops a photo to 4:3 and compresses it, so menus load fast on mobile data. */
export async function toDishPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This file is not a photo we can read. Use JPEG, PNG or WebP.");
  });
  const width = Math.min(SIZE, bitmap.width);
  const height = Math.round(width * 0.75);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(
    bitmap,
    (width - bitmap.width * scale) / 2,
    (height - bitmap.height * scale) / 2,
    bitmap.width * scale,
    bitmap.height * scale,
  );
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
}
