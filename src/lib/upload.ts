/**
 * Client helper for profile image uploads.
 *
 * Posts the file to POST /api/upload-image (which proxies to ImgBB
 * with the server-side API key) and resolves with the hosted image
 * URL. Throws an Error carrying the server's message on failure, so
 * callers can show it and offer the fallback image-URL input.
 */
export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("image", file);

  const response = await fetch("/api/upload-image", {
    method: "POST",
    body: formData,
  });
  const data = (await response.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
  };
  if (!response.ok || !data.url) {
    throw new Error(data.error ?? "ছবি আপলোড করা যায়নি");
  }
  return data.url;
}
