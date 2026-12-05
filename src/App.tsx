import React, { useState, useEffect, useCallback } from 'react';
import {
  ImageItem,
  ImageRotation,
  PDFSettingsState,
  ToastMessage,
  ConversionProgressState,
  ConversionResult,
  PDFToolId,
} from './types';
import { processUploadedFile } from './utils/imageProcessor';
import { generatePDF } from './utils/pdfGenerator';
import { createSampleImageFiles } from './utils/sampleImages';

import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ImageWorkspace } from './components/ImageWorkspace';
import { PDFSettings } from './components/PDFSettings';
import { ProgressModal } from './components/ProgressModal';
import { SuccessModal } from './components/SuccessModal';
import { HowItWorks } from './components/HowItWorks';
import { PrivacySection } from './components/PrivacySection';
import { AboutSection } from './components/AboutSection';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { PDFToolsSection } from './components/tools/PDFToolsSection';
import { PDFToolView } from './components/tools/PDFToolView';
import { PDF_TOOLS } from './components/tools/toolRegistry';
import { Images } from 'lucide-react';

const VALID_TOOL_IDS = new Set<string>(PDF_TOOLS.map((t) => t.id));

function readToolFromHash(): PDFToolId | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash.startsWith('tool/')) {
    const candidate = hash.slice('tool/'.length);
    if (VALID_TOOL_IDS.has(candidate)) return candidate as PDFToolId;
  }
  return null;
}

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('imagetopdf_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  // Active PDF Tool route (null = main Image to PDF homepage)
  const [activeTool, setActiveTool] = useState<PDFToolId | null>(() => readToolFromHash());

  // Images state
  const [images, setImages] = useState<ImageItem[]>([]);
  const [isProcessingSamples, setIsProcessingSamples] = useState(false);

  // PDF Settings state
  const [settings, setSettings] = useState<PDFSettingsState>({
    pageSize: 'a4',
    orientation: 'auto',
    imageFit: 'fit',
    margin: 'small',
    quality: 'high',
    fileName: 'images-to-pdf',
  });

  // Conversion & Modal states
  const [progress, setProgress] = useState<ConversionProgressState>({
    isConverting: false,
    current: 0,
    total: 0,
    percent: 0,
    statusText: '',
  });
  const [conversionResult, setConversionResult] = useState<ConversionResult | null>(null);

  // Toast notifications state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Apply dark mode class to root HTML element
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('imagetopdf_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('imagetopdf_theme', 'light');
    }
  }, [darkMode]);

  // Sync active tool with browser hash navigation (Back/Forward support)
  useEffect(() => {
    const handleHashChange = () => {
      setActiveTool(readToolFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = 'toast_' + Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);

    // Auto dismiss after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Upload handling
  const handleFilesSelected = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    let addedCount = 0;
    const newItems: ImageItem[] = [];

    for (const file of fileArray) {
      try {
        const item = await processUploadedFile(file);
        newItems.push(item);
        addedCount++;
      } catch (err) {
        addToast('warning', err instanceof Error ? err.message : `Failed to load ${file.name}`);
      }
    }

    if (addedCount > 0) {
      setImages((prev) => [...prev, ...newItems]);
      addToast(
        'success',
        addedCount === 1
          ? `1 image added successfully`
          : `${addedCount} images added successfully`
      );

      // Smooth scroll to workspace
      setTimeout(() => {
        const workspaceEl = document.getElementById('image-workspace');
        if (workspaceEl) {
          workspaceEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  };

  // Load procedural sample images for testing
  const handleLoadSamples = async () => {
    try {
      setIsProcessingSamples(true);
      const samples = await createSampleImageFiles();
      setImages((prev) => [...prev, ...samples]);
      addToast('success', `Loaded ${samples.length} sample images (JPG, PNG, WEBP)`);

      setTimeout(() => {
        const workspaceEl = document.getElementById('image-workspace');
        if (workspaceEl) {
          workspaceEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } catch (err) {
      addToast('error', 'Failed to generate sample images');
    } finally {
      setIsProcessingSamples(false);
    }
  };

  // Rotation
  const handleRotateImage = (id: string) => {
    setImages((prev) =>
      prev.map((img) => {
        if (img.id === id) {
          const nextRotation: ImageRotation =
            img.rotation === 0
              ? 90
              : img.rotation === 90
              ? 180
              : img.rotation === 180
              ? 270
              : 0;
          addToast('info', `Rotated "${img.name}" to ${nextRotation}°`);
          return { ...img, rotation: nextRotation };
        }
        return img;
      })
    );
  };

  const handleRotateAll = () => {
    setImages((prev) =>
      prev.map((img) => {
        const nextRotation: ImageRotation =
          img.rotation === 0
            ? 90
            : img.rotation === 90
            ? 180
            : img.rotation === 180
            ? 270
            : 0;
        return { ...img, rotation: nextRotation };
      })
    );
    addToast('info', 'Rotated all images 90° clockwise');
  };

  // Deletion
  const handleDeleteImage = (id: string) => {
    const itemToDelete = images.find((img) => img.id === id);
    if (itemToDelete) {
      URL.revokeObjectURL(itemToDelete.previewUrl);
    }
    setImages((prev) => prev.filter((img) => img.id !== id));
    addToast('info', 'Image deleted');
  };

  const handleClearAll = () => {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
    addToast('info', 'All images cleared');
  };

  // Cleanup object URLs on unmount to prevent browser memory leaks
  useEffect(() => {
    return () => {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      if (conversionResult) {
        URL.revokeObjectURL(conversionResult.url);
      }
    };
  }, [conversionResult, images]);

  // Reorder
  const handleReorder = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= images.length) return;

    setImages((prev) => {
      const updated = [...prev];
      const [movedItem] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, movedItem);
      return updated;
    });
  };

  // Trigger PDF conversion
  const handleConvert = async () => {
    if (images.length === 0) {
      addToast('warning', 'Please upload at least one image.');
      return;
    }

    try {
      setProgress({
        isConverting: true,
        current: 0,
        total: images.length,
        percent: 0,
        statusText: 'Starting PDF conversion...',
      });

      // Revoke previous conversion result URL if one existed
      if (conversionResult) {
        URL.revokeObjectURL(conversionResult.url);
        setConversionResult(null);
      }

      const result = await generatePDF(images, settings, (p) => {
        setProgress(p);
      });

      setConversionResult(result);
      addToast('success', 'PDF created successfully!');

      // Trigger automatic browser download
      const downloadLink = document.createElement('a');
      downloadLink.href = result.url;
      downloadLink.download = result.fileName;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch (err) {
      console.error('PDF generation error:', err);
      addToast(
        'error',
        err instanceof Error ? err.message : 'Unable to process images. Please try again.'
      );
    } finally {
      setProgress((prev) => ({ ...prev, isConverting: false }));
    }
  };

  const handleDownloadAgain = () => {
    if (!conversionResult) return;
    const downloadLink = document.createElement('a');
    downloadLink.href = conversionResult.url;
    downloadLink.download = conversionResult.fileName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    addToast('success', `Downloading ${conversionResult.fileName}`);
  };

  const handleCreateNew = () => {
    if (conversionResult) {
      URL.revokeObjectURL(conversionResult.url);
      setConversionResult(null);
    }
    handleClearAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTool = useCallback((toolId: PDFToolId) => {
    setActiveTool(toolId);
    if (window.location.hash !== `#tool/${toolId}`) {
      window.history.pushState(null, '', `#tool/${toolId}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateHome = useCallback(() => {
    setActiveTool(null);
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    if (activeTool !== null) {
      setActiveTool(null);
      if (window.location.hash) {
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeTool]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Sticky Header */}
      <Header
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        onNavigateHome={handleNavigateHome}
        onNavigateSection={handleNavigateSection}
        activeTool={activeTool}
      />

      <main className="flex-1">
        {activeTool ? (
          <PDFToolView
            toolId={activeTool}
            onBackHome={handleNavigateHome}
            onSelectTool={handleSelectTool}
            onToast={addToast}
          />
        ) : (
          <>
            {/* Hero & Primary Upload Section */}
            <Hero
              onFilesSelected={handleFilesSelected}
              onLoadSamples={handleLoadSamples}
              isProcessingSamples={isProcessingSamples}
            />

            {/* Dynamic Image Workspace & Settings Area */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-10">
              {images.length > 0 ? (
                <>
                  {/* Workspace with grid, reorder, rotate & delete */}
                  <ImageWorkspace
                    images={images}
                    onRotateImage={handleRotateImage}
                    onRotateAll={handleRotateAll}
                    onDeleteImage={handleDeleteImage}
                    onClearAll={handleClearAll}
                    onReorder={handleReorder}
                    onAddMoreFiles={handleFilesSelected}
                  />

                  {/* PDF Settings & Convert Button */}
                  <PDFSettings
                    settings={settings}
                    onChange={setSettings}
                    onConvert={handleConvert}
                    isConverting={progress.isConverting}
                    imageCount={images.length}
                  />
                </>
              ) : (
                /* Empty State */
                <div
                  id="empty-state-card"
                  className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 p-12 text-center max-w-lg mx-auto"
                >
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-4">
                    <Images className="w-8 h-8" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-700 dark:text-slate-300">
                    No images selected
                  </h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                    Upload one or more images using the drop area above to begin customizing your PDF.
                  </p>
                </div>
              )}
            </div>

            {/* Dedicated PDF Tools Suite Section */}
            <PDFToolsSection onSelectTool={handleSelectTool} />

            {/* Informational Sections */}
            <HowItWorks />
            <PrivacySection />
            <AboutSection />
          </>
        )}
      </main>

      {/* Footer */}
      <Footer
        onNavigateHome={handleNavigateHome}
        onNavigateSection={handleNavigateSection}
      />

      {/* Modals & Notifications */}
      <ProgressModal progress={progress} />
      <SuccessModal
        result={conversionResult}
        onDownloadAgain={handleDownloadAgain}
        onCreateNew={handleCreateNew}
        onClose={() => setConversionResult(null)}
      />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
