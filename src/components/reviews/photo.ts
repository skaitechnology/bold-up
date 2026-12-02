import { REVIEW_PHOTO_MAX_BYTES, REVIEW_PHOTO_TYPES } from "./model";

/** Phone photos can be large: they are made smaller below before anything is sent. */
const INPUT_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Draws the picture again on a canvas and saves it as a new JPEG. The new file holds the
 * pixels only: the GPS position, the date and the device written inside the original
 * (EXIF) never leave the person's device. Throws when the file is not a usable image.
 */
export async function cleanPhoto(file: File, maxSide = 1600): Promise<Blob> {
  if (!(REVIEW_PHOTO_TYPES as readonly string[]).includes(file.type) || file.size > INPUT_MAX_BYTES) throw new Error("photo_invalid");
  // "from-image" keeps the right way up, which is otherwise written in the EXIF data
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
  if (!blob || blob.size > REVIEW_PHOTO_MAX_BYTES) throw new Error("photo_invalid");
  return blob;
}
