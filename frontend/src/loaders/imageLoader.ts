import type { DeckDocument } from '../types/document';

export async function loadImageDocument(
  file: File,
  extension: string,
): Promise<DeckDocument> {
  const objectUrl = URL.createObjectURL(file);

  return {
    id: crypto.randomUUID(),
    fileName: file.name,
    extension,
    kind: 'image',
    pages: [
      {
        index: 0,
        pageNumber: 1,
        label: file.name,
        type: 'image',
        imageUrl: objectUrl,
        imageAlt: file.name,
      },
    ],
    dispose: () => {
      URL.revokeObjectURL(objectUrl);
    },
  };
}
