import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export interface GeneratePdfOptions {
  element: HTMLElement;
  filename?: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'a4' | 'letter';
  scale?: number;
  backgroundColor?: string;
  onProgress?: (progress: number, stage: string) => void;
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
  };
}

/**
 * High-fidelity PDF generator converting a DOM element into a crisp, multi-page PDF using html2canvas & jsPDF.
 */
export async function generatePdfFromElement(options: GeneratePdfOptions): Promise<{ pdf: jsPDF; filename: string }> {
  const {
    element,
    filename = 'aha-theory-document.pdf',
    orientation = 'portrait',
    format = 'a4',
    scale = 2,
    backgroundColor = '#ffffff',
    onProgress,
    metadata
  } = options;

  try {
    onProgress?.(10, 'Инициализация DOM-рендерера...');

    // Temporarily ensure element styles are clean for rendering
    const originalOverflow = element.style.overflow;
    element.style.overflow = 'visible';

    onProgress?.(25, 'Захват страниц в Canvas (html2canvas)...');

    const canvas = await html2canvas(element, {
      scale: Math.max(1.5, Math.min(scale, 3)), // 2x or 3x for retina clarity
      useCORS: true,
      allowTaint: true,
      backgroundColor: backgroundColor,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
      imageTimeout: 15000,
    });

    element.style.overflow = originalOverflow;

    onProgress?.(65, 'Обработка страниц и расчет пагинации...');

    // A4 dimensions in mm: 210 x 297
    const pageWidth = orientation === 'portrait' ? 210 : 297;
    const pageHeight = orientation === 'portrait' ? 297 : 210;

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    const pdf = new jsPDF({
      orientation: orientation,
      unit: 'mm',
      format: format,
      compress: true
    });

    if (metadata) {
      pdf.setProperties({
        title: metadata.title || 'AHA Document',
        author: metadata.author || 'Ministry of AHA',
        subject: metadata.subject || 'Theory Archive',
        keywords: metadata.keywords || 'AHA, Theory, Research',
        creator: 'Ministry of AHA Platform'
      });
    }

    onProgress?.(80, 'Компиляция векторного PDF (jsPDF)...');

    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    let heightLeft = imgHeight;
    let position = 0;
    let pageCount = 0;

    // Render first page
    pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
    heightLeft -= pageHeight;
    pageCount++;

    // Add subsequent pages if document height exceeds single A4 page
    while (heightLeft > 2) {
      position = -(pageCount * pageHeight);
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pageHeight;
      pageCount++;
    }

    onProgress?.(95, 'Финализация документа...');

    const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

    onProgress?.(100, 'Готово!');

    return { pdf, filename: cleanFilename };
  } catch (error) {
    console.error('PDF Generation Failed:', error);
    throw error;
  }
}

/**
 * Quick helper to generate and trigger direct browser download
 */
export async function downloadPdfFromElement(options: GeneratePdfOptions): Promise<void> {
  const { pdf, filename } = await generatePdfFromElement(options);
  pdf.save(filename);
}
