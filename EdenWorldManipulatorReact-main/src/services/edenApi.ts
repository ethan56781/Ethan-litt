import { gzip } from 'pako';

export type RemoteWorld = {
  name: string;
  key: string;
  timestamp?: number;
};

/**
 * Query the public Eden listing.
 * Endpoint mirrors the legacy client: http://app.edengame.net/list2.php?search=<term>
 */
export async function searchWorlds(term: string): Promise<RemoteWorld[]> {
  // Use Vite dev proxy to avoid CORS: see vite.config.ts
  const res = await fetch(`/eden/list2.php?search=${encodeURIComponent(term)}`, {
    method: 'GET',
    // if the server requires, we could add headers here; keeping minimal
  });
  if (!res.ok) {
    throw new Error(`Search failed (${res.status})`);
  }
  const text = await res.text();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const results: RemoteWorld[] = [];
  // Observed format: alternating lines: <file>.eden then <display>.name
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const fileLine = lines[i];
    const nameLine = lines[i + 1];
    if (!fileLine.toLowerCase().endsWith('.eden')) continue;
    const key = fileLine;
    const display =
      nameLine.toLowerCase().endsWith('.name') && nameLine.length > 5
        ? nameLine.slice(0, -5)
        : nameLine;
    results.push({ name: display, key });
  }
  return results;
}

/**
 * Download a world by key (filename) from the public files endpoint.
 * Returns the raw bytes as ArrayBuffer; loadWorldFromArrayBuffer will handle gzip detection.
 */
export async function downloadWorld(key: string): Promise<ArrayBuffer> {
  const safeKey = normalizeKey(key);
  // Use Vite dev proxy to avoid CORS: see vite.config.ts
  // Encode the filename to handle special characters
  const url = `/eden-files/${encodeURIComponent(safeKey)}`;
  const res = await fetch(url, {
    method: 'GET'
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => 'Unknown error');
    throw new Error(`Download failed (${res.status}): ${errorText}`);
  }
  // Return raw ArrayBuffer - loadWorldFromArrayBuffer will detect and handle gzip
  return res.arrayBuffer();
}

function normalizeKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.toLowerCase().endsWith('.eden')) return trimmed;
  return `${trimmed}.eden`;
}

/**
 * Upload a world file to the server.
 * Requires the world bytes and a preview image.
 * Uses multipart/form-data POST to upload2.php endpoint.
 */
export async function uploadWorld(
  worldBytes: Uint8Array,
  previewImage: Blob,
  worldName: string
): Promise<void> {
  // Check if already gzipped - if so, keep it compressed; if not, compress it
  // The server expects gzipped files based on the original iOS code
  let fileBytes: Uint8Array;
  if (worldBytes.length >= 2 && worldBytes[0] === 0x1f && worldBytes[1] === 0x8b) {
    // Already gzipped, use as-is
    fileBytes = worldBytes;
  } else {
    // Compress with gzip
    fileBytes = gzip(worldBytes);
  }

  // Create multipart form data
  const formData = new FormData();
  
  // Add world file - ensure we have a proper ArrayBuffer
  const worldArray = new Uint8Array(fileBytes);
  const worldBlob = new Blob([worldArray], { type: 'application/octet-stream' });
  formData.append('uploaded', worldBlob, 'file.bin');
  
  // Add preview image
  formData.append('uploaded2', previewImage, 'image.bin');

  // Use Vite dev proxy to avoid CORS: see vite.config.ts
  // The server expects a query parameter (user ID) to avoid NullPointerException
  const uploadUrl = '/eden/upload2.php?uid=web';
  const res = await fetch(uploadUrl, {
    method: 'POST',
    body: formData
    // Don't set Content-Type header - browser will set it with boundary for multipart/form-data
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Upload failed (${res.status}): ${errorText}`);
  }

  const responseText = await res.text();
  // Check for success indicators
  if (responseText.includes('success') || responseText.includes('OK') || responseText.trim().length === 0) {
    return; // Success
  }
  throw new Error(`Upload failed: ${responseText}`);
}
