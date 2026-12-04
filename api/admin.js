import crypto from 'node:crypto';
import { secret, issueSession, hasSession, cookie, sameOrigin, reply, branchState, publish } from '../lib/vercel-admin.js';

export default {
  async fetch(request) {
    if (!sameOrigin(request)) return reply(403, { error: 'Origine non autorisée.' });
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    try {
      if (request.method !== 'POST') return reply(405, { error: 'Méthode non autorisée.' });
      if (body.action === 'login') {
        const email = Buffer.from(String(body.email || '').trim().toLowerCase());
        const password = Buffer.from(String(body.password || ''));
        const expectedEmail = Buffer.from(secret('ADMIN_EMAIL').trim().toLowerCase());
        const expectedPassword = Buffer.from(secret('ADMIN_PASSWORD'));
        const match = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
        if (!match(email, expectedEmail) || !match(password, expectedPassword)) return reply(401, { error: 'Adresse e-mail ou mot de passe incorrect.' });
        return reply(200, { ok: true }, { 'Set-Cookie': cookie(issueSession(), 8 * 60 * 60) });
      }
      if (!hasSession(request)) return reply(401, { error: 'Votre session a expiré. Reconnectez-vous.' });
      if (body.action === 'logout') return reply(200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
      if (body.action === 'list') {
        const { items } = await branchState();
        return reply(200, { items });
      }
      if (body.action !== 'publish') return reply(400, { error: 'Action inconnue.' });
      if (!Array.isArray(body.files) || body.files.length !== 1) return reply(400, { error: 'Publiez une photo à la fois.' });
      const { items } = await branchState();
      const files = [];
      const added = body.files.map(file => {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type || '') || !/^[A-Za-z0-9+/]+=*$/.test(file.data || '') || Buffer.byteLength(file.data, 'base64') > 2_000_000) throw new Error('Une image est invalide ou dépasse 2 Mo.');
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        const id = crypto.randomUUID();
        files.push({ path: `assets/photos/uploads/${id}.${ext}`, content: file.data });
        const event = String(file.event || '').trim().slice(0, 80);
        const title = String(file.title || '').trim().slice(0, 120);
        if (!event || !title) throw new Error('Le titre et l’événement sont obligatoires.');
        return { src: `assets/photos/uploads/${id}.${ext}`, titre: title, categorie: event, date: String(file.date || '').slice(0, 30), une: Boolean(file.homepage), id };
      });
      const updated = [...added, ...items];
      if (updated.length > 500) throw new Error('La galerie a atteint sa limite de 500 photos.');
      await publish(files, updated);
      return reply(200, { ok: true, items: added });
    } catch (error) {
      console.error('Administration RMJ:', error.message);
      const status = /Configuration Vercel manquante/.test(error.message) ? 503 : 400;
      return reply(status, { error: status === 503 ? error.message : error.message.startsWith('GitHub API') ? 'La publication GitHub a échoué. Vérifiez le jeton et les droits du dépôt.' : error.message });
    }
  },
};
