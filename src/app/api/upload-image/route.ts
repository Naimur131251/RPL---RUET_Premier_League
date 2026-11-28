import { NextResponse } from "next/server";

/**
 * POST /api/upload-image — profile image upload via ImgBB.
 *
 * Accepts multipart form-data with a single "image" file field,
 * validates it (image MIME type, max 5MB), forwards it to ImgBB as
 * base64, and returns the hosted URL as { url }. The API key stays
 * server-side (IMGBB_API_KEY); when it is not configured the route
 * answers an honest 503 so the UI can fall back to a plain image-URL
 * input instead of pretending the upload worked.
 */

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request) {
  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "ছবি আপলোড সার্ভিস কনফিগার করা নেই (IMGBB_API_KEY সেট করা হয়নি)",
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "সঠিক তথ্য পাঠানো হয়নি" },
      { status: 400 }
    );
  }

  const file = formData.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "কোনো ছবি পাঠানো হয়নি" },
      { status: 400 }
    );
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "শুধুমাত্র ছবি ফাইল আপলোড করা যাবে" },
      { status: 400 }
    );
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "ছবির আকার সর্বোচ্চ ৫MB হতে পারবে" },
      { status: 400 }
    );
  }

  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const imgbbBody = new FormData();
    imgbbBody.append("image", base64);

    const imgbbResponse = await fetch(
      `https://api.imgbb.com/1/upload?key=${apiKey}`,
      { method: "POST", body: imgbbBody }
    );
    const imgbbJson = (await imgbbResponse.json().catch(() => null)) as {
      data?: { url?: string };
    } | null;
    const url = imgbbJson?.data?.url;
    if (!imgbbResponse.ok || !url) {
      console.error(
        "[upload-image] ImgBB upload failed:",
        imgbbResponse.status
      );
      return NextResponse.json(
        { error: "ছবি আপলোড করা যায়নি, আবার চেষ্টা করুন" },
        { status: 502 }
      );
    }
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[upload-image] upload failed:", error);
    return NextResponse.json(
      { error: "ছবি আপলোড করা যায়নি, আবার চেষ্টা করুন" },
      { status: 502 }
    );
  }
}
