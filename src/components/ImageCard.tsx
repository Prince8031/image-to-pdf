import React from 'react';
import {
  RotateCw,
  Trash2,
  GripVertical,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from 'lucide-react';
import { ImageItem } from '../types';
import { formatBytes } from '../utils/imageProcessor';

interface ImageCardProps {
  image: ImageItem;
  index: number;
  total: number;
  onRotate: (id: string) => void;
  onDelete: (id: string) => void;
  onMove: (index: number, newIndex: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  isDraggingThis: boolean;
  isDragOverTarget: boolean;
}

export const ImageCard: React.FC<ImageCardProps> = ({
  image,
  index,
  total,
  onRotate,
  onDelete,
  onMove,
  onDragStart,
  onDragOver,
  onDragEnd,
  isDraggingThis,
  isDragOverTarget,
}) => {
  const rotationClass = {
    0: 'rotate-0',
    90: 'rotate-90',
    180: 'rotate-180',
    270: 'rotate-270',
  }[image.rotation];

  // When rotated 90 or 270, the effective display dimensions invert
  const effectiveW = image.rotation === 90 || image.rotation === 270 ? image.height : image.width;
  const effectiveH = image.rotation === 90 || image.rotation === 270 ? image.width : image.height;

  return (
    <div
      id={`image-card-${image.id}`}
      draggable
      onDragStart={(e) => onDragStart(e, index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDragEnd={onDragEnd}
      className={`group relative flex flex-col rounded-2xl bg-white dark:bg-slate-900 border transition-all duration-200 shadow-sm hover:shadow-md overflow-hidden ${
        isDraggingThis
          ? 'opacity-40 scale-95 border-indigo-500 ring-2 ring-indigo-400'
          : isDragOverTarget
          ? 'border-indigo-600 dark:border-indigo-400 ring-2 ring-indigo-500 scale-[1.02] shadow-indigo-500/20'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* Card Header with Page Badge and Drag Handle */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {/* Drag handle */}
          <div
            className="cursor-grab active:cursor-grabbing p-1 -ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
            title="Drag to reorder"
            aria-label="Drag handle to reorder page"
          >
            <GripVertical className="w-4 h-4" />
          </div>

          {/* Page Badge */}
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
            Page {index + 1}
          </span>
        </div>

        {/* Reorder Left/Right buttons for accessibility & touch */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            id={`move-left-${image.id}`}
            onClick={() => onMove(index, index - 1)}
            disabled={index === 0}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25 disabled:cursor-not-allowed hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Move earlier in PDF"
            aria-label={`Move image ${index + 1} earlier`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            id={`move-right-${image.id}`}
            onClick={() => onMove(index, index + 1)}
            disabled={index === total - 1}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25 disabled:cursor-not-allowed hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Move later in PDF"
            aria-label={`Move image ${index + 1} later`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Thumbnail Container */}
      <div className="relative aspect-4/3 w-full bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-3 overflow-hidden">
        {/* Subtle grid background for transparency */}
        <div
          className="absolute inset-0 opacity-15 dark:opacity-25 pointer-events-none bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:12px_12px]"
          aria-hidden="true"
        />

        <img
          src={image.previewUrl}
          alt={image.name}
          referrerPolicy="no-referrer"
          className={`max-w-full max-h-full object-contain rounded-md shadow-xs transition-transform duration-300 ease-in-out ${rotationClass}`}
        />

        {/* Current Rotation Badge */}
        {image.rotation !== 0 && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-mono font-medium backdrop-blur-xs">
            {image.rotation}°
          </span>
        )}
      </div>

      {/* Info details */}
      <div className="p-3.5 flex flex-col gap-1 border-t border-slate-100 dark:border-slate-800">
        <p
          className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate"
          title={image.name}
        >
          {image.name}
        </p>

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
          <span className="flex items-center gap-1">
            <Maximize2 className="w-3 h-3 text-slate-400" />
            {effectiveW} × {effectiveH}
          </span>
          <span>{formatBytes(image.size)}</span>
        </div>
      </div>

      {/* Card Action Controls: Rotate & Delete */}
      <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
        <button
          type="button"
          id={`rotate-btn-${image.id}`}
          onClick={() => onRotate(image.id)}
          className="py-2.5 px-3 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          title="Rotate 90 degrees clockwise"
          aria-label={`Rotate ${image.name} 90 degrees`}
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Rotate</span>
        </button>

        <button
          type="button"
          id={`delete-btn-${image.id}`}
          onClick={() => onDelete(image.id)}
          className="py-2.5 px-3 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50/60 dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          title="Delete image"
          aria-label={`Delete ${image.name}`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
};
