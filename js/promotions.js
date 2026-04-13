import { CONFIG } from './utils.js';

export function promotionBlocks() {
  if (!CONFIG.ENABLE_PROMO) return [];
  return [
    {
      type: 'banner',
      label: 'Patrocinado',
      text: 'Apoie o projeto e desbloqueie vantagens.',
      href: CONFIG.PROMO_LINK,
    },
  ];
}

export function socialLinks() {
  return [
    { label: 'Instagram', href: 'https://instagram.com' },
    { label: 'Discord', href: 'https://discord.com' },
  ];
}
