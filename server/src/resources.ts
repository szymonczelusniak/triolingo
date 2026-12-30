import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PrismaClient } from '@prisma/client';
import type {
  PdfAnnotationDTO,
  PdfResourceStateDTO,
  PdfResourceSummaryDTO,
  PdfResourcesListResponseDTO,
  UpdatePdfResourceStateInput,
} from '@triolingo/shared';
import { safeJsonParse } from './services.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const PDF_RESOURCES_DIR = path.resolve(__dirname, '../../data/resources/pdf');

function ensureResourcesDir() {
  fs.mkdirSync(PDF_RESOURCES_DIR, { recursive: true });
}

function estimatePdfPages(filePath: string): number {
  try {
    const buf = fs.readFileSync(filePath);
    const latin = buf.toString('latin1');
    const matches = latin.match(/\/Type\s*\/Page(?![sA-Za-z])/g);
    return Math.max(1, matches ? matches.length : 1);
  } catch {
    return 1;
  }
}

function toDisplayTitle(filename: string): string {
  return filename
    .replace(/\.pdf$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function resolveSafePdfPath(resourceId: string): string | null {
  ensureResourcesDir();
  const decoded = decodeURIComponent(resourceId);
  if (!decoded || decoded.includes('..') || decoded.includes('/') || decoded.includes('\\')) {
    return null;
  }
  const files = fs.readdirSync(PDF_RESOURCES_DIR).filter((f) => f.toLowerCase().endsWith('.pdf'));
  const match = files.find((f) => f.replace(/\.pdf$/i, '') === decoded || f === decoded);
  if (!match) return null;
  const resolved = path.resolve(PDF_RESOURCES_DIR, match);
  if (!resolved.startsWith(PDF_RESOURCES_DIR)) return null;
  return resolved;
}

export async function listPdfResources(
  db: PrismaClient,
  userId: string
): Promise<PdfResourcesListResponseDTO> {
  ensureResourcesDir();
  const files = fs
    .readdirSync(PDF_RESOURCES_DIR)
    .filter((f) => f.toLowerCase().endsWith('.pdf'))
    .sort((a, b) => a.localeCompare(b));

  const states = await db.pdfResourceState.findMany({ where: { userId } });
  const stateMap = new Map(states.map((s) => [s.resourceId, s]));

  const resources: PdfResourceSummaryDTO[] = files.map((filename) => {
    const id = filename.replace(/\.pdf$/i, '');
    const fullPath = path.join(PDF_RESOURCES_DIR, filename);
    const stat = fs.statSync(fullPath);
    const saved = stateMap.get(id);
    const pageCount = saved?.totalPages && saved.totalPages > 0 ? saved.totalPages : estimatePdfPages(fullPath);
    const annotations = saved
      ? safeJsonParse<PdfAnnotationDTO[]>(saved.annotationsJson, [])
      : [];

    return {
      id,
      filename,
      title: toDisplayTitle(filename),
      sizeBytes: stat.size,
      pageCount,
      currentPage: saved?.currentPage ?? 1,
      completionPercent: saved?.completionPercent ?? 0,
      lastReadAt: saved ? saved.lastReadAt.toISOString() : null,
      annotationCount: annotations.length,
    };
  });

  return {
    resources,
    directory: 'data/resources/pdf/',
  };
}

export async function getPdfResourceState(
  db: PrismaClient,
  userId: string,
  resourceId: string
): Promise<PdfResourceStateDTO | null> {
  const filePath = resolveSafePdfPath(resourceId);
  if (!filePath) return null;
  const canonicalId = path.basename(filePath).replace(/\.pdf$/i, '');

  const saved = await db.pdfResourceState.findUnique({
    where: { userId_resourceId: { userId, resourceId: canonicalId } },
  });

  if (!saved) {
    return {
      resourceId: canonicalId,
      currentPage: 1,
      totalPages: estimatePdfPages(filePath),
      scrollOffset: 0,
      zoom: 1.0,
      completionPercent: 0,
      annotations: [],
      lastReadAt: null,
    };
  }

  return {
    resourceId: canonicalId,
    currentPage: saved.currentPage,
    totalPages: saved.totalPages,
    scrollOffset: saved.scrollOffset,
    zoom: saved.zoom,
    completionPercent: saved.completionPercent,
    annotations: safeJsonParse<PdfAnnotationDTO[]>(saved.annotationsJson, []),
    lastReadAt: saved.lastReadAt.toISOString(),
  };
}

export async function upsertPdfResourceState(
  db: PrismaClient,
  userId: string,
  resourceId: string,
  input: UpdatePdfResourceStateInput
): Promise<PdfResourceStateDTO | null> {
  const filePath = resolveSafePdfPath(resourceId);
  if (!filePath) return null;
  const canonicalId = path.basename(filePath).replace(/\.pdf$/i, '');
  const fallbackPages = estimatePdfPages(filePath);
  const totalPages = input.totalPages ?? fallbackPages;
  const safePage = Math.max(1, Math.min(totalPages, input.currentPage));
  const safePct = Math.max(0, Math.min(100, input.completionPercent));

  const saved = await db.pdfResourceState.upsert({
    where: { userId_resourceId: { userId, resourceId: canonicalId } },
    update: {
      currentPage: safePage,
      totalPages,
      scrollOffset: input.scrollOffset,
      zoom: input.zoom,
      completionPercent: safePct,
      annotationsJson: JSON.stringify(input.annotations),
      lastReadAt: new Date(),
    },
    create: {
      userId,
      resourceId: canonicalId,
      currentPage: safePage,
      totalPages,
      scrollOffset: input.scrollOffset,
      zoom: input.zoom,
      completionPercent: safePct,
      annotationsJson: JSON.stringify(input.annotations),
      lastReadAt: new Date(),
    },
  });

  return {
    resourceId: canonicalId,
    currentPage: saved.currentPage,
    totalPages: saved.totalPages,
    scrollOffset: saved.scrollOffset,
    zoom: saved.zoom,
    completionPercent: saved.completionPercent,
    annotations: safeJsonParse<PdfAnnotationDTO[]>(saved.annotationsJson, []),
    lastReadAt: saved.lastReadAt.toISOString(),
  };
}
