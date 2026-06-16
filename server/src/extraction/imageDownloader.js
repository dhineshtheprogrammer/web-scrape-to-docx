const MIME_BY_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};

function guessMimeFromUrl(url) {
  const match = url.split('?')[0].match(/\.([a-zA-Z0-9]+)$/);
  if (!match) return null;
  return MIME_BY_EXT[match[1].toLowerCase()] || null;
}

async function downloadImages(context, images) {
  const results = [];

  for (const image of images) {
    try {
      const response = await context.request.get(image.absoluteUrl);
      if (!response.ok()) {
        results.push({ ...image, dataBase64: null, mimeType: null });
        continue;
      }
      const buffer = await response.body();
      const contentType = response.headers()['content-type'];
      const mimeType = (contentType ? contentType.split(';')[0].trim() : null) || guessMimeFromUrl(image.absoluteUrl);
      results.push({ ...image, dataBase64: buffer.toString('base64'), mimeType });
    } catch {
      results.push({ ...image, dataBase64: null, mimeType: null });
    }
  }

  return results;
}

module.exports = { downloadImages, guessMimeFromUrl };
