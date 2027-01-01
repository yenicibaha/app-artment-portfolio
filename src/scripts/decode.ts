/** Opens pictures in a thread of its own, so that a large one never stops the flight. */
interface Ask { id: number; url: string; limit: number }
const io = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage(m: unknown, move?: Transferable[]): void };
io.onmessage = async ({ data: { id, url, limit } }) => {
  try {
    const whole = await createImageBitmap(await fetch(url).then((r) => r.blob())), { width: w, height: h } = whole, k = Math.min(1, limit / Math.max(w, h));
    const bitmap = await createImageBitmap(whole, { imageOrientation: "flipY", premultiplyAlpha: "none", ...(k < 1 && { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: "high" as const }) });
    whole.close(); io.postMessage({ id, bitmap, w, h }, [bitmap]);
  } catch { io.postMessage({ id }); }
};
