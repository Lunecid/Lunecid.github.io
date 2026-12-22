import type { APIRoute } from 'astro';
import { faviconPng } from '../lib/favicon';

// Static endpoint: dist/apple-touch-icon.png, the site's mark on a full, opaque 180 px square (final fix 2 item 21).
export const GET: APIRoute = () => new Response(new Uint8Array(faviconPng(180, { square: true })), { headers: { 'Content-Type': 'image/png' } });
