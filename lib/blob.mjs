import { BlobServiceClient } from "@azure/storage-blob";

// Azure Blob helper backed by Azurite locally (AZURE_STORAGE_CONNECTION_STRING).
// Falls back to a no-op (returns null url) if storage is not configured, so the
// prototype still works without blob emulation running.

function getContainerClient() {
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || "form-uploads";
  if (!connectionString) return null;
  const service = BlobServiceClient.fromConnectionString(connectionString);
  return service.getContainerClient(containerName);
}

export async function uploadBuffer(blobName, buffer, contentType = "application/octet-stream") {
  const container = getContainerClient();
  if (!container) return null;
  await container.createIfNotExists();
  const blockBlob = container.getBlockBlobClient(blobName);
  await blockBlob.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: contentType },
  });
  return blockBlob.url;
}

function blobNameFromUrl(blobUrl, containerName) {
  if (!blobUrl) return null;
  let parsed;
  try {
    parsed = new URL(blobUrl);
  } catch {
    return null;
  }
  const marker = `/${containerName}/`;
  const idx = parsed.pathname.indexOf(marker);
  if (idx < 0) return null;
  const encoded = parsed.pathname.slice(idx + marker.length);
  return decodeURIComponent(encoded);
}

async function downloadBlobBufferByUrl(blobUrl) {
  const container = getContainerClient();
  if (!container) return null;
  const blobName = blobNameFromUrl(blobUrl, container.containerName);
  if (!blobName) return null;
  const blobClient = container.getBlobClient(blobName);
  const response = await blobClient.download();
  const stream = response.readableStreamBody;
  if (!stream) return null;
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function deleteBlobByUrl(blobUrl) {
  const container = getContainerClient();
  if (!container) return false;
  const blobName = blobNameFromUrl(blobUrl, container.containerName);
  if (!blobName) return false;
  const blockBlob = container.getBlockBlobClient(blobName);
  await blockBlob.deleteIfExists();
  return true;
}

export async function readBlobAsBase64ByUrl(blobUrl) {
  const buffer = await downloadBlobBufferByUrl(blobUrl);
  if (!buffer) return null;
  return buffer.toString("base64");
}

export async function deleteBlobsByPrefix(prefix) {
  const container = getContainerClient();
  if (!container) return 0;
  let deleted = 0;
  for await (const blob of container.listBlobsFlat({ prefix })) {
    await container.deleteBlob(blob.name);
    deleted += 1;
  }
  return deleted;
}

export function isBlobConfigured() {
  return Boolean(process.env.AZURE_STORAGE_CONNECTION_STRING);
}
