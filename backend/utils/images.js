// MIME headers can be spoofed. Checking the first bytes gives an additional
// server-side guard before a file is sent to Cloudinary or written locally.
export function isSupportedImageBuffer(buffer) {
  if (!buffer || buffer.length < 8) return false;
  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  return isPng || isJpeg;
}
