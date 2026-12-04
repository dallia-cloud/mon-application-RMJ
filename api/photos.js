import { branchState, reply } from '../lib/vercel-admin.js';

export default {
  async fetch(request) {
    if (request.method !== 'GET') return reply(405, { error: 'Méthode non autorisée.' });
    try {
      const { items } = await branchState();
      return Response.json(items, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } });
    } catch (error) {
      console.error('Lecture photos:', error.message);
      return reply(500, { error: 'Impossible de charger les photos.' });
    }
  },
};
