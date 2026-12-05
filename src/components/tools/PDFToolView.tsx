import React from 'react';
import { PDFToolId, ToastMessage } from '../../types';
import { ToolShell } from './ToolShell';
import { MergePDFTool } from './MergePDFTool';
import { CompressPDFTool } from './CompressPDFTool';
import { SplitPDFTool } from './SplitPDFTool';
import { PDFToImageTool } from './PDFToImageTool';
import { RotatePDFTool } from './RotatePDFTool';
import { WatermarkPDFTool } from './WatermarkPDFTool';
import { ProtectPDFTool } from './ProtectPDFTool';
import { AddPageNumbersTool } from './AddPageNumbersTool';
import { DeletePagesTool } from './DeletePagesTool';
import { OrganizePDFTool } from './OrganizePDFTool';
import { SignPDFTool } from './SignPDFTool';
import { OCRPDFTool } from './OCRPDFTool';

interface PDFToolViewProps {
  toolId: PDFToolId;
  onBackHome: () => void;
  onSelectTool: (toolId: PDFToolId) => void;
  onToast: (type: ToastMessage['type'], message: string) => void;
}

export const PDFToolView: React.FC<PDFToolViewProps> = ({
  toolId,
  onBackHome,
  onSelectTool,
  onToast,
}) => {
  return (
    <ToolShell
      toolId={toolId}
      onBackHome={onBackHome}
      onSelectTool={onSelectTool}
    >
      {toolId === 'merge-pdf' && <MergePDFTool onToast={onToast} />}
      {toolId === 'compress-pdf' && <CompressPDFTool onToast={onToast} />}
      {toolId === 'split-pdf' && <SplitPDFTool onToast={onToast} />}
      {toolId === 'pdf-to-image' && <PDFToImageTool onToast={onToast} />}
      {toolId === 'rotate-pdf' && <RotatePDFTool onToast={onToast} />}
      {toolId === 'watermark-pdf' && <WatermarkPDFTool onToast={onToast} />}
      {toolId === 'protect-pdf' && <ProtectPDFTool onToast={onToast} />}
      {toolId === 'add-page-numbers' && <AddPageNumbersTool onToast={onToast} />}
      {toolId === 'delete-pdf-pages' && <DeletePagesTool onToast={onToast} />}
      {toolId === 'organize-pdf' && <OrganizePDFTool onToast={onToast} />}
      {toolId === 'sign-pdf' && <SignPDFTool onToast={onToast} />}
      {toolId === 'ocr-pdf' && <OCRPDFTool onToast={onToast} />}
    </ToolShell>
  );
};
