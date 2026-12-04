import { branchState, reply } from '../lib/vercel-admin.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return reply(res, 405, { error: 'Méthode non autorisée.' });
  try {
    const { items } = await branchState();
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return res.status(200).json(items);
  } catch (error) {
    console.error('Lecture photos:', error.message);
    return reply(res, 500, { error: 'Impossible de charger les photos.' });
  }
};
