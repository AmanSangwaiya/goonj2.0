import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Configure Cloudinary using environment variables.
 *
 * Required environment variables:
 * CLOUDINARY_CLOUD_NAME
 * CLOUDINARY_API_KEY
 * CLOUDINARY_API_SECRET
 */
export function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  // Make sure ALL Cloudinary variables exist
  if (!cloudName || !apiKey || !apiSecret) {
    console.error("❌ Cloudinary configuration missing:", {
      cloudName: Boolean(cloudName),
      apiKey: Boolean(apiKey),
      apiSecret: Boolean(apiSecret),
    });

    return false;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return true;
}

/**
 * Upload an image buffer to Cloudinary.
 *
 * Example:
 * const result = await uploadBuffer(
 *   req.file.buffer,
 *   "goonj/announcements"
 * );
 *
 * result.secure_url -> image URL
 * result.public_id  -> Cloudinary public ID
 */
export function uploadBuffer(buffer, folder = "goonj/gallery") {
  return new Promise((resolve, reject) => {
    if (!buffer) {
      return reject(new Error("No image buffer received"));
    }

    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          console.error("❌ Cloudinary upload failed:", error);
          reject(error);
          return;
        }

        if (!result) {
          const error = new Error(
            "Cloudinary upload completed without a result"
          );

          console.error("❌", error.message);
          reject(error);
          return;
        }

        console.log("✅ Cloudinary upload successful");
        console.log("Image URL:", result.secure_url);
        console.log("Public ID:", result.public_id);

        resolve(result);
      }
    );

    stream.on("error", (error) => {
      console.error("❌ Cloudinary stream error:", error);
      reject(error);
    });

    stream.end(buffer);
  });
}

/**
 * Local development fallback.
 *
 * IMPORTANT:
 * Do not rely on this for production on Render.
 * Render's filesystem is temporary and files can disappear
 * after a restart/redeploy.
 */
export async function saveBufferLocally(
  buffer,
  originalName,
  folder = "general"
) {
  if (!buffer) {
    throw new Error("No image buffer received");
  }

  const originalExtension = path
    .extname(originalName || "")
    .toLowerCase();

  let ext = ".jpg";

  if (originalExtension === ".png") {
    ext = ".png";
  } else if (
    originalExtension === ".jpeg" ||
    originalExtension === ".jpg"
  ) {
    ext = ".jpg";
  } else if (originalExtension === ".webp") {
    ext = ".webp";
  }

  const relativeDir = path.join("uploads", folder);
  const absoluteDir = path.resolve(relativeDir);

  await fs.mkdir(absoluteDir, {
    recursive: true,
  });

  const fileName = `${Date.now()}-${randomUUID()}${ext}`;

  const absoluteFilePath = path.join(
    absoluteDir,
    fileName
  );

  await fs.writeFile(
    absoluteFilePath,
    buffer
  );

  console.log(
    "⚠️ Image saved locally:",
    absoluteFilePath
  );

  return `/uploads/${folder}/${fileName}`.replaceAll(
    "\\",
    "/"
  );
}

/**
 * Delete an image from Cloudinary using its public_id.
 */
export async function deleteCloudinaryImage(publicId) {
  if (!publicId) {
    return;
  }

  if (!configureCloudinary()) {
    console.error(
      "❌ Cannot delete Cloudinary image because Cloudinary is not configured"
    );
    return;
  }

  try {
    const result = await cloudinary.uploader.destroy(
      publicId,
      {
        resource_type: "image",
      }
    );

    console.log(
      "✅ Cloudinary delete result:",
      result.result
    );

    return result;
  } catch (error) {
    console.error(
      "❌ Cloudinary delete failed:",
      error
    );

    throw error;
  }
}