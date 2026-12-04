(() => {
  const loginPanel = document.getElementById('login-panel');
  const editorPanel = document.getElementById('editor-panel');
  const loginMessage = document.getElementById('login-message');
  const publishMessage = document.getElementById('publish-message');
  const loginForm = document.getElementById('login-form');
  const publishForm = document.getElementById('publish-form');
  const fileInput = document.getElementById('photo-file');
  const preview = document.getElementById('photo-preview');
  const eventSelect = document.getElementById('event-select');
  const otherField = document.getElementById('other-event-field');
  const passwordInput = document.getElementById('admin-password');
  const passwordToggle = document.getElementById('password-toggle');
  let selectedFile = null;

  passwordToggle.addEventListener('click', () => {
    const reveal = passwordInput.type === 'password';
    passwordInput.type = reveal ? 'text' : 'password';
    passwordToggle.setAttribute('aria-pressed', String(reveal));
    passwordToggle.setAttribute('aria-label', reveal ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
  });

  document.getElementById('forgot-password').addEventListener('click', () => {
    const help = document.getElementById('password-help');
    help.hidden = !help.hidden;
  });

  async function api(body) {
    const response = await fetch('/api/admin', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Le service Admin n’est pas disponible (réponse ${response.status}). Ouvrez le site déployé sur Vercel et vérifiez que le dernier déploiement est terminé.`);
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Une erreur est survenue.');
    return result;
  }

  function message(element, text, error = false) {
    element.textContent = text;
    element.classList.toggle('error', error);
  }

  function showEditor(items = []) {
    loginPanel.hidden = true;
    editorPanel.hidden = false;
    renderItems(items);
  }

  function renderItems(items) {
    document.getElementById('photo-count').textContent = `${items.length} photo${items.length > 1 ? 's' : ''}`;
    const list = document.getElementById('published-list');
    list.innerHTML = '';
    items.slice(0, 24).forEach(photo => {
      const row = document.createElement('article');
      row.className = 'admin-photo-row';
      const image = document.createElement('img'); image.src = photo.src; image.alt = '';
      const text = document.createElement('span'); text.innerHTML = `<strong></strong><small></small>`;
      text.querySelector('strong').textContent = photo.titre;
      text.querySelector('small').textContent = `${photo.categorie || 'Sans événement'}${photo.date ? ` · ${photo.date}` : ''}${photo.une ? ' · Accueil' : ''}`;
      row.append(image, text); list.appendChild(row);
    });
  }

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = loginForm.querySelector('button'); button.disabled = true; message(loginMessage, 'Connexion…');
    try { await api({ action: 'login', email: loginForm.email.value, password: loginForm.password.value }); const { items } = await api({ action: 'list' }); showEditor(items); }
    catch (error) { message(loginMessage, error.message, true); }
    finally { button.disabled = false; }
  });

  eventSelect.addEventListener('change', () => {
    const other = eventSelect.value === 'autre'; otherField.hidden = !other;
    otherField.querySelector('input').required = other;
  });

  fileInput.addEventListener('change', () => {
    selectedFile = fileInput.files[0] || null;
    if (!selectedFile) { preview.hidden = true; return; }
    if (!/^image\/(jpeg|png|webp)$/.test(selectedFile.type)) { message(publishMessage, 'Choisissez une image JPG, PNG ou WebP.', true); fileInput.value = ''; selectedFile = null; return; }
    const image = preview.querySelector('img'); image.src = URL.createObjectURL(selectedFile);
    preview.querySelector('span').textContent = selectedFile.name; preview.hidden = false;
  });

  function optimize(file) {
    return new Promise((resolve, reject) => {
      const image = new Image(); const url = URL.createObjectURL(file);
      image.onload = () => {
        const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height); URL.revokeObjectURL(url);
        canvas.toBlob(blob => {
          if (!blob) return reject(new Error('Impossible de préparer cette image.'));
          if (blob.size > 1_800_000) return reject(new Error('Image encore trop volumineuse après optimisation.'));
          const reader = new FileReader(); reader.onload = () => resolve({ data: reader.result.split(',')[1], type: 'image/jpeg' }); reader.onerror = reject; reader.readAsDataURL(blob);
        }, 'image/jpeg', 0.86);
      };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Cette image ne peut pas être ouverte.')); };
      image.src = url;
    });
  }

  publishForm.addEventListener('submit', async event => {
    event.preventDefault(); if (!selectedFile) return;
    const button = publishForm.querySelector('button[type="submit"]'); button.disabled = true; message(publishMessage, 'Optimisation et publication…');
    try {
      const image = await optimize(selectedFile);
      const eventName = eventSelect.value === 'autre' ? publishForm.otherEvent.value.trim() : eventSelect.value;
      const { items } = await api({ action: 'publish', files: [{ ...image, title: publishForm.title.value.trim(), event: eventName, date: publishForm.date.value.trim(), homepage: publishForm.homepage.checked }] });
      message(publishMessage, 'Photo publiée. Le site se met à jour automatiquement après le déploiement Vercel.');
      publishForm.reset(); selectedFile = null; preview.hidden = true; otherField.hidden = true; otherField.querySelector('input').required = false;
      const current = await api({ action: 'list' }); renderItems(current.items || items);
    } catch (error) { message(publishMessage, error.message, true); }
    finally { button.disabled = false; }
  });

  document.getElementById('logout-button').addEventListener('click', async () => {
    try { await api({ action: 'logout' }); } catch {}
    editorPanel.hidden = true; loginPanel.hidden = false; loginForm.reset();
  });

  api({ action: 'list' }).then(({ items }) => showEditor(items)).catch(() => {});
})();
