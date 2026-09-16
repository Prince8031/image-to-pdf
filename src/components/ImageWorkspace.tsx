import React, { useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  RotateCw,
  ArrowUpDown,
  Images,
} from 'lucide-react';
import { ImageItem } from '../types';
import { ImageCard } from './ImageCard';

interface ImageWorkspaceProps {
  images: ImageItem[];
  onRotateImage: (id: string) => void;
  onRotateAll: () => void;
  onDeleteImage: (id: string) => void;
  onClearAll: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onAddMoreFiles: (files: FileList | File[]) => void;
}

export const ImageWorkspace: React.FC<ImageWorkspaceProps> = ({
  images,
  onRotateImage,
  onRotateAll,
  onDeleteImage,
  onClearAll,
  onReorder,
  onAddMoreFiles,
}) => {
  const addMoreInputRef = useRef<HTMLInputElement>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // Some browsers need setData to enable dragging
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragEnd = () => {
    if (
      draggedIndex !== null &&
      dragOverIndex !== null &&
      draggedIndex !== dragOverIndex
    ) {
      onReorder(draggedIndex, dragOverIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleAddMoreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddMoreFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div id="image-workspace" className="space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Images className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Your Images
            </h2>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {images.length} {images.length === 1 ? 'image' : 'images'} selected • Drag cards to reorder PDF pages
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Add More input */}
          <input
            ref={addMoreInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleAddMoreChange}
            id="add-more-file-input"
          />

          <button
            type="button"
            id="add-more-images-button"
            onClick={() => addMoreInputRef.current?.click()}
            className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow transition-all inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500"
          >
            <Plus className="w-4 h-4" />
            <span>Add More</span>
          </button>

          <button
            type="button"
            id="rotate-all-button"
            onClick={onRotateAll}
            className="px-3 sm:px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer border border-slate-200 dark:border-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Rotate all images 90° clockwise"
          >
            <RotateCw className="w-4 h-4 text-slate-500" />
            <span>Rotate All</span>
          </button>

          <button
            type="button"
            id="clear-all-images-button"
            onClick={onClearAll}
            className="px-3 sm:px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer border border-rose-200 dark:border-rose-900/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            title="Remove all uploaded images"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Helper Banner */}
      <div className="flex flex-col sm:flex-row gap-1 sm:items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-2">
        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>Tip: The generated PDF will follow the exact order shown below.</span>
        </div>
        <span className="font-mono text-slate-600 dark:text-slate-400">Total: {(images.reduce((acc, i) => acc + i.size, 0) / (1024 * 1024)).toFixed(1)} MB</span>
      </div>

      {/* Responsive Grid: Desktop 3-4, Tablet 2, Mobile 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
        {images.map((image, index) => (
          <ImageCard
            key={image.id}
            image={image}
            index={index}
            total={images.length}
            onRotate={onRotateImage}
            onDelete={onDeleteImage}
            onMove={onReorder}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            isDraggingThis={draggedIndex === index}
            isDragOverTarget={dragOverIndex === index && draggedIndex !== index}
          />
        ))}

        {/* Quick Add More Card in grid */}
        <button
          type="button"
          id="grid-add-more-card"
          onClick={() => addMoreInputRef.current?.click()}
          className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/50 hover:bg-indigo-50/30 dark:bg-slate-900/30 dark:hover:bg-indigo-950/20 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all cursor-pointer min-h-[260px] group"
        >
          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:border-indigo-300 transition-transform">
            <Plus className="w-6 h-6 text-indigo-500" />
          </div>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
            Add More Images
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            JPG, PNG, WEBP
          </span>
        </button>
      </div>
    </div>
  );
};
