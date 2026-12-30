import { z } from 'zod';

export const PDF_ANNOTATION_TOOLS = ['select', 'highlight', 'pen', 'note', 'eraser'] as const;
export type PdfAnnotationTool = (typeof PDF_ANNOTATION_TOOLS)[number];

export const PDF_HIGHLIGHT_COLORS = ['yellow', 'jade', 'coral'] as const;
export type PdfHighlightColor = (typeof PDF_HIGHLIGHT_COLORS)[number];

export const PdfPointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const PdfAnnotationSchema = z.discriminatedUnion('kind', [
  z.object({
    id: z.string().min(1).max(80),
    kind: z.literal('highlight'),
    page: z.number().int().min(1),
    color: z.enum(PDF_HIGHLIGHT_COLORS),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    w: z.number().min(0).max(1),
    h: z.number().min(0).max(1),
  }),
  z.object({
    id: z.string().min(1).max(80),
    kind: z.literal('stroke'),
    page: z.number().int().min(1),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    width: z.number().min(1).max(12),
    points: z.array(PdfPointSchema).min(2).max(2000),
  }),
  z.object({
    id: z.string().min(1).max(80),
    kind: z.literal('note'),
    page: z.number().int().min(1),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    text: z.string().trim().min(1).max(600),
  }),
]);

export type PdfAnnotationDTO = z.infer<typeof PdfAnnotationSchema>;

export const UpdatePdfResourceStateSchema = z.object({
  currentPage: z.number().int().min(1).max(5000),
  totalPages: z.number().int().min(1).max(5000).optional(),
  scrollOffset: z.number().min(0).max(1000000).default(0),
  zoom: z.number().min(0.5).max(3.0).default(1.0),
  completionPercent: z.number().int().min(0).max(100),
  annotations: z.array(PdfAnnotationSchema).max(1000).default([]),
});

export type UpdatePdfResourceStateInput = z.infer<typeof UpdatePdfResourceStateSchema>;

export interface PdfResourceSummaryDTO {
  id: string;
  filename: string;
  title: string;
  sizeBytes: number;
  pageCount: number;
  currentPage: number;
  completionPercent: number;
  lastReadAt: string | null;
  annotationCount: number;
}

export interface PdfResourceStateDTO {
  resourceId: string;
  currentPage: number;
  totalPages: number;
  scrollOffset: number;
  zoom: number;
  completionPercent: number;
  annotations: PdfAnnotationDTO[];
  lastReadAt: string | null;
}

export interface PdfResourcesListResponseDTO {
  resources: PdfResourceSummaryDTO[];
  directory: string;
}
