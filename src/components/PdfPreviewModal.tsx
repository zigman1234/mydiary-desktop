import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Printer, Download, ExternalLink, X, FileText } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { getDesktopBridge } from '../platform/desktopBridge';
import { saveOrDownloadFile } from '../utils/fileUtils';
import { showToast } from '../utils/dialog';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfPreviewModalProps {
  isOpen: boolean;
  title: string;
  defaultFileName: string;
  base64Pdf: string;
  onClose: () => void;
}

const decodeBase64ToUint8Array = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  isOpen,
  title,
  defaultFileName,
  base64Pdf,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const pagesContainerRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEscapeKey(isOpen, onClose);
  useFocusTrap(modalRef, isOpen);

  useEffect(() => {
    if (!isOpen || !base64Pdf) return;
    let cancelled = false;
    const loadingTaskRef = { current: null as pdfjsLib.PDFDocumentLoadingTask | null };

    const renderAllPages = async () => {
      setRendering(true);
      setRenderError(null);
      try {
        const bytes = decodeBase64ToUint8Array(base64Pdf);
        const loadingTask = pdfjsLib.getDocument({ data: bytes });
        loadingTaskRef.current = loadingTask;
        const activeDoc = await loadingTask.promise;
        if (cancelled) return;

        setPageCount(activeDoc.numPages);
        const container = pagesContainerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const dpr = Math.max(2, window.devicePixelRatio || 1);
        for (let pageNum = 1; pageNum <= activeDoc.numPages; pageNum++) {
          const page = await activeDoc.getPage(pageNum);
          if (cancelled) return;

          const cssViewport = page.getViewport({ scale: 1.25 });
          const renderViewport = page.getViewport({ scale: 1.25 * dpr });

          const canvas = document.createElement('canvas');
          canvas.className = 'pdf-preview-canvas';
          canvas.width = Math.floor(renderViewport.width);
          canvas.height = Math.floor(renderViewport.height);
          canvas.style.width = `${Math.floor(cssViewport.width)}px`;
          canvas.style.height = `${Math.floor(cssViewport.height)}px`;

          container.appendChild(canvas);
          await page.render({ canvas, viewport: renderViewport }).promise;
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setRenderError(msg);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    void renderAllPages();

    return () => {
      cancelled = true;
      if (pagesContainerRef.current) {
        pagesContainerRef.current.innerHTML = '';
      }
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
      }
    };
  }, [isOpen, base64Pdf]);

  if (!isOpen) return null;

  const handlePrintCanvases = () => {
    const container = pagesContainerRef.current;
    if (!container) return;
    const canvases = Array.from(container.querySelectorAll('canvas'));
    if (canvases.length === 0) {
      showToast('인쇄할 페이지가 아직 렌더링되지 않았습니다.', 'warning');
      return;
    }

    const imgTags = canvases
      .map(
        (canvas) =>
          `<div class="print-page"><img src="${canvas.toDataURL('image/png')}" alt="PDF Page" /></div>`
      )
      .join('');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  html, body { margin: 0; padding: 0; background: #ffffff; }
  .print-page { page-break-after: always; width: 210mm; height: 297mm; display: flex; align-items: center; justify-content: center; }
  .print-page:last-child { page-break-after: auto; }
  .print-page img { width: 100%; height: auto; max-height: 297mm; object-fit: contain; display: block; }
</style>
</head>
<body>${imgTags}</body>
</html>`);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) document.body.removeChild(iframe);
      }, 1500);
    }, 250);
  };

  const handleSavePdf = async () => {
    await saveOrDownloadFile({
      defaultFileName,
      base64Data: base64Pdf,
      filterType: 'pdf',
      mimeType: 'application/pdf',
      successMessage: 'PDF 문서가 성공적으로 저장되었습니다.',
    });
  };

  const handleOpenExternalViewer = async () => {
    const bridge = getDesktopBridge();
    if (!bridge.openTempPdf) return;
    const res = await bridge.openTempPdf({ defaultFileName, base64Pdf });
    if (!res.success && res.error) {
      showToast(`외부 뷰어 열기 실패: ${res.error}`, 'error');
    }
  };

  return (
    <div className="help-modal-overlay" onClick={onClose}>
      <div
        ref={modalRef}
        className="pdf-preview-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-preview-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pdf-preview-modal-header">
          <div className="pdf-preview-title-group">
            <FileText size={18} />
            <h3 id="pdf-preview-modal-title">{title}</h3>
            {pageCount > 0 && <span className="pdf-preview-page-badge">총 {pageCount}페이지</span>}
          </div>
          <div className="pdf-preview-actions">
            <button
              type="button"
              className="btn-primary sm"
              onClick={handlePrintCanvases}
              disabled={rendering || pageCount === 0}
            >
              <Printer size={14} /> 인쇄
            </button>
            <button
              type="button"
              className="btn-secondary sm"
              onClick={handleSavePdf}
              disabled={rendering || !base64Pdf}
            >
              <Download size={14} /> PDF 저장
            </button>
            {getDesktopBridge().openTempPdf && (
              <button
                type="button"
                className="btn-secondary sm"
                onClick={handleOpenExternalViewer}
                disabled={rendering || !base64Pdf}
                title="OS 기본 PDF 뷰어로 열어 확인합니다 (앱 종료 시 임시 파일 자동 삭제)"
              >
                <ExternalLink size={14} /> 외부 뷰어
              </button>
            )}
            <button
              type="button"
              className="confirm-modal-close"
              onClick={onClose}
              aria-label="닫기"
              title="닫기 (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="pdf-preview-modal-body">
          {rendering && <p className="pdf-preview-status">PDF 문서를 렌더링하는 중입니다...</p>}
          {renderError && <p className="pdf-preview-error">PDF 미리보기 오류: {renderError}</p>}
          <div ref={pagesContainerRef} className="pdf-preview-pages" />
        </div>
      </div>
    </div>
  );
};
