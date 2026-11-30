import { useEffect, useMemo, useState } from 'react';
import { cropToSquare, decodeImage, type DpCrop } from './render';

/**
 * Decodes the stored original once, then derives the square used by the animations from the crop.
 * Returns the full bitmap (for the crop editor) and the cropped square (for the animations).
 */
export function useDpSource(blob: Blob | null | undefined, crop: DpCrop) {
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    setError(null);
    if (!blob) {
      setBitmap(null);
      return;
    }
    decodeImage(blob).then(
      (b) => {
        if (dead) b.close();
        else setBitmap(b);
      },
      () => {
        if (!dead) {
          setBitmap(null);
          setError('That file could not be read as an image.');
        }
      },
    );
    return () => {
      dead = true;
    };
  }, [blob]);

  const square = useMemo(() => (bitmap ? cropToSquare(bitmap, crop) : null), [bitmap, crop.zoom, crop.cx, crop.cy]); // eslint-disable-line react-hooks/exhaustive-deps
  return { bitmap, square, error };
}
