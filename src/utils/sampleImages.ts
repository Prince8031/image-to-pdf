import { ImageItem } from '../types';

interface SampleConfig {
  name: string;
  width: number;
  height: number;
  title: string;
  subtitle: string;
  bgGradient: [string, string];
  format: 'image/jpeg' | 'image/png' | 'image/webp';
}

const SAMPLE_TEMPLATES: SampleConfig[] = [
  {
    name: 'sample-project-report.jpg',
    width: 1200,
    height: 1600,
    title: 'Project Architecture Report',
    subtitle: 'Confidential • Q3 Milestone • 2026',
    bgGradient: ['#1e293b', '#0f172a'],
    format: 'image/jpeg',
  },
  {
    name: 'sample-design-mockup.png',
    width: 1600,
    height: 1200,
    title: 'Dashboard UI Mockup',
    subtitle: 'Vector Layout & Components',
    bgGradient: ['#0284c7', '#0369a1'],
    format: 'image/png',
  },
  {
    name: 'sample-invoice-receipt.webp',
    width: 1000,
    height: 1400,
    title: 'Official Invoice #4092',
    subtitle: 'Paid in Full • Total: $1,450.00',
    bgGradient: ['#059669', '#065f46'],
    format: 'image/webp',
  },
  {
    name: 'sample-photography.jpg',
    width: 1500,
    height: 1000,
    title: 'Landscape Showcase',
    subtitle: 'Golden Hour • 35mm Lens • f/2.8',
    bgGradient: ['#b45309', '#78350f'],
    format: 'image/jpeg',
  },
];

export async function createSampleImageFiles(): Promise<ImageItem[]> {
  const items: ImageItem[] = [];

  for (let i = 0; i < SAMPLE_TEMPLATES.length; i++) {
    const config = SAMPLE_TEMPLATES[i];
    const canvas = document.createElement('canvas');
    canvas.width = config.width;
    canvas.height = config.height;
    const ctx = canvas.getContext('2d');

    if (!ctx) continue;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, config.width, config.height);
    grad.addColorStop(0, config.bgGradient[0]);
    grad.addColorStop(1, config.bgGradient[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, config.width, config.height);

    // Grid pattern
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = 0; x < config.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, config.height);
      ctx.stroke();
    }
    for (let y = 0; y < config.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(config.width, y);
      ctx.stroke();
    }

    // Inner card border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 3;
    const padding = 50;
    ctx.strokeRect(padding, padding, config.width - padding * 2, config.height - padding * 2);

    // Decorative circle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(config.width / 2, config.height / 2 - 40, Math.min(config.width, config.height) * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Text: Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.title, config.width / 2, config.height / 2 - 30);

    // Text: Subtitle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '28px system-ui, -apple-system, sans-serif';
    ctx.fillText(config.subtitle, config.width / 2, config.height / 2 + 40);

    // Badge: Format
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    const badgeW = 240;
    const badgeH = 46;
    const badgeX = config.width / 2 - badgeW / 2;
    const badgeY = config.height / 2 + 100;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 23);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`FORMAT: ${config.format.split('/')[1].toUpperCase()} • ${config.width}x${config.height}`, config.width / 2, badgeY + badgeH / 2);

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, config.format, 0.9));
    if (!blob) continue;

    const file = new File([blob], config.name, { type: config.format });
    const previewUrl = URL.createObjectURL(file);

    items.push({
      id: 'sample_' + i + '_' + Date.now(),
      file,
      name: config.name,
      size: file.size,
      type: config.format,
      previewUrl,
      width: config.width,
      height: config.height,
      rotation: 0,
    });
  }

  return items;
}
