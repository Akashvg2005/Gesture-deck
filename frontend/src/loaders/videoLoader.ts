import type { DeckDocument } from '../types/document';

export async function loadVideoDocument(
  file: File,
  extension: string,
): Promise<DeckDocument> {
  const videoUrl = URL.createObjectURL(file);

  return {
    id: crypto.randomUUID(),
    fileName: file.name,
    extension,
    kind: 'video',
    pages: [
      {
        index: 0,
        pageNumber: 1,
        label: file.name,
        type: 'video',
        videoUrl,
      },
    ],
    dispose: () => {
      URL.revokeObjectURL(videoUrl);
    },
  };
}
