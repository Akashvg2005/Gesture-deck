import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  preserveOrder: false,
});

function asArray(val) {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function normalizeZipPath(baseDir, target) {
  const combined = target.startsWith('/')
    ? target.slice(1)
    : `${baseDir}/${target}`;
  const parts = combined.split('/');
  const resolved = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function extractTextRunsFromNode(node, runs) {
  if (node === null || node === undefined) return;
  if (typeof node === 'string' || typeof node === 'number') {
    runs.push(String(node));
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      extractTextRunsFromNode(item, runs);
    }
    return;
  }
  if (typeof node === 'object') {
    if ('t' in node) {
      extractTextRunsFromNode(node.t, runs);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('@_')) continue;
      extractTextRunsFromNode(value, runs);
    }
  }
}

function extractNotesTextFromXml(notesXml) {
  const parsed = xmlParser.parse(notesXml);
  const spTree = parsed?.notes?.cSld?.spTree;
  if (!spTree) return '';

  const shapes = asArray(spTree.sp);
  const paragraphs = [];

  for (const shape of shapes) {
    const placeholder = shape?.nvSpPr?.nvPr?.ph;
    const phType = placeholder?.['@_type'];
    // Skip slide thumbnail and slide number placeholders
    if (phType === 'sldImg' || phType === 'sldNum' || phType === 'hdr' || phType === 'ftr') {
      continue;
    }

    const txBody = shape?.txBody;
    if (!txBody) continue;

    for (const para of asArray(txBody.p)) {
      const runs = [];
      for (const r of asArray(para.r)) {
        extractTextRunsFromNode(r?.t, runs);
      }
      for (const fld of asArray(para.fld)) {
        extractTextRunsFromNode(fld?.t, runs);
      }
      const line = runs.join('').trim();
      if (line.length > 0) {
        paragraphs.push(line);
      }
    }
  }

  return paragraphs.join('\n').trim();
}

async function getOrderedSlidePaths(zip) {
  const presFile = zip.file('ppt/presentation.xml');
  const presRelsFile = zip.file('ppt/_rels/presentation.xml.rels');

  if (presFile && presRelsFile) {
    try {
      const presParsed = xmlParser.parse(await presFile.async('string'));
      const relsParsed = xmlParser.parse(await presRelsFile.async('string'));

      const relMap = new Map();
      for (const rel of asArray(relsParsed?.Relationships?.Relationship)) {
        if (rel?.['@_Id'] && rel?.['@_Target']) {
          relMap.set(
            rel['@_Id'],
            normalizeZipPath('ppt', rel['@_Target']),
          );
        }
      }

      const slideIds = asArray(presParsed?.presentation?.sldIdLst?.sldId);
      const ordered = [];
      for (const sldId of slideIds) {
        const rId = sldId?.['@_id'] && sldId?.['@_r:id'] ? sldId['@_r:id'] : sldId?.['@_id'];
        // With removeNSPrefix: true, r:id becomes @_id which can collide with numeric id if both exist;
        // check raw regex fallback if needed.
        if (typeof rId === 'string' && relMap.has(rId)) {
          ordered.push(relMap.get(rId));
        }
      }

      if (ordered.length > 0) {
        return ordered;
      }

      // Direct attribute order-safe regex extraction for r:id on sldId
      const presXmlRaw = await presFile.async('string');
      const rIdMatches = [...presXmlRaw.matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)];
      const regexOrdered = rIdMatches
        .map((m) => relMap.get(m[1]))
        .filter(Boolean);
      if (regexOrdered.length > 0) {
        return regexOrdered;
      }
    } catch {
      // Fallback to numeric slide sorting below
    }
  }

  return Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const na = Number.parseInt(a.match(/slide(\d+)\.xml$/)?.[1] ?? '0', 10);
      const nb = Number.parseInt(b.match(/slide(\d+)\.xml$/)?.[1] ?? '0', 10);
      return na - nb;
    });
}

/**
 * Extracts speaker notes per slide (0-indexed) from a PPTX buffer.
 * Returns an array of strings with length equal to the slide count.
 */
export async function extractPptxNotes(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = await getOrderedSlidePaths(zip);
  const notes = [];

  for (const slidePath of slidePaths) {
    const slideFileName = slidePath.split('/').pop();
    const relsPath = `ppt/slides/_rels/${slideFileName}.rels`;
    const relsFile = zip.file(relsPath);

    if (!relsFile) {
      notes.push('');
      continue;
    }

    const relsXml = await relsFile.async('string');
    const relsParsed = xmlParser.parse(relsXml);
    const relationships = asArray(relsParsed?.Relationships?.Relationship);
    const notesRel = relationships.find((rel) =>
      String(rel?.['@_Type'] ?? '').endsWith('/notesSlide'),
    );

    if (!notesRel?.['@_Target']) {
      notes.push('');
      continue;
    }

    const notesPath = normalizeZipPath('ppt/slides', notesRel['@_Target']);
    const notesFile = zip.file(notesPath);
    if (!notesFile) {
      notes.push('');
      continue;
    }

    const notesXml = await notesFile.async('string');
    notes.push(extractNotesTextFromXml(notesXml));
  }

  return notes;
}
