// Never give an arbitrary local file a navigable, same-origin object URL.
// Only inert raster MIME types can be previewed; downloads are binary.
export type EvidenceSelection = {
  name: string;
  bytes: Blob;
  previewUrl: string | null;
};

export function selectEvidenceFile(bytes: Blob, name: string): EvidenceSelection {
  let image: Blob | null = null;
  switch (bytes.type) {
    case 'image/png': image = new Blob([bytes], { type: 'image/png' }); break;
    case 'image/jpeg': image = new Blob([bytes], { type: 'image/jpeg' }); break;
    case 'image/webp': image = new Blob([bytes], { type: 'image/webp' }); break;
  }
  return { name, bytes, previewUrl: image ? URL.createObjectURL(image) : null };
}

export function releaseEvidenceFile(selection: EvidenceSelection | null) {
  if (selection?.previewUrl) URL.revokeObjectURL(selection.previewUrl);
}

export function downloadEvidenceFile(selection: EvidenceSelection) {
  const binary = new Blob([selection.bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(binary);
  const link = document.createElement('a');
  link.href = url;
  link.download = selection.name.replace(/[\\/]/g, '_') || 'evidence';
  try {
    link.click();
  } finally {
    // Let the browser consume the URL before releasing the binary.
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}
