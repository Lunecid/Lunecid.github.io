import type { APIRoute } from 'astro';
import { faviconPng, icoFromPngs } from '../lib/favicon';

// Static endpoint: dist/favicon.ico, the site's mark at 16 and 32 px (final fix 2 item 21).
export const GET: APIRoute = () => {
  const ico = icoFromPngs([16, 32].map((size) => ({ size, png: faviconPng(size) })));
  return new Response(new Uint8Array(ico), { headers: { 'Content-Type': 'image/x-icon' } });
};
