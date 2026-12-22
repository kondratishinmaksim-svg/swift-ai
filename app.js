(function () {
  // Запасной URL релея по умолчанию (замени на свой Cloudflare Worker)
  const DEFAULT_RELAY = 'https://swift-ai-relay.YOUR_SUBDOMAIN.workers.dev';

  const params = new URLSearchParams(window.location.search);
  const pairInput = document.getElementById('pairCode');
  const apiKeyInput = document.getElementById('apiKey');
  const modelSelect = document.getElementById('model');
  const styleSelect = document.getElementById('replyStyle');
  const relayInput = document.getElementById('relayUrl');
  const statusEl = document.getElementById('status');

  const urlPair = (params.get('pair') || '').trim().toUpperCase();
  const urlRelay = (params.get('relay') || '').trim();

  if (urlPair) pairInput.value = urlPair;
  relayInput.value = urlRelay || localStorage.getItem('swift_relay_url') || DEFAULT_RELAY;

  function showStatus(text, type) {
    statusEl.textContent = text;
    statusEl.className = 'status ' + (type || 'info');
  }

  // Подгружаем список моделей из control.json рядом на GitHub Pages
  fetch('control.json?t=' + Date.now())
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data && Array.isArray(data.models) && data.models.length > 0) {
        modelSelect.innerHTML = '';
        data.models.forEach(m => {
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = m.name;
          modelSelect.appendChild(opt);
        });
      }
    })
    .catch(() => {});

  document.getElementById('toggleKey').addEventListener('click', function () {
    const isPwd = apiKeyInput.type === 'password';
    apiKeyInput.type = isPwd ? 'text' : 'password';
    this.textContent = isPwd ? 'Скрыть' : 'Показать';
  });

  document.getElementById('checkBtn').addEventListener('click', async function () {
    const key = apiKeyInput.value.trim();
    if (!key) {
      showStatus('Сначала вставьте OpenRouter API-ключ.', 'err');
      return;
    }
    showStatus('Проверяем ключ в OpenRouter...', 'info');
    try {
      const res = await fetch('https://openrouter.ai/api/v1/key', {
        headers: { 'Authorization': 'Bearer ' + key }
      });
      if (res.ok) {
        const info = await res.json();
        const label = (info && info.data && info.data.label) ? (' (' + info.data.label + ')') : '';
        showStatus('Ключ рабочий!' + label, 'ok');
      } else {
        showStatus('OpenRouter отклонил ключ (HTTP ' + res.status + ').', 'err');
      }
    } catch (e) {
      showStatus('Ошибка сети при проверке ключа: ' + e.message, 'err');
    }
  });

  document.getElementById('sendBtn').addEventListener('click', async function () {
    const code = pairInput.value.trim().toUpperCase();
    const apiKey = apiKeyInput.value.trim();
    const model = modelSelect.value;
    const replyStyle = styleSelect.value;
    const relay = relayInput.value.trim().replace(/\/+$/, '');

    if (!code) {
      showStatus('Введите код с экрана часов (или откройте сайт по QR).', 'err');
      return;
    }
    if (!apiKey || apiKey.length < 10) {
      showStatus('Введите корректный OpenRouter API Key.', 'err');
      return;
    }
    if (!relay || relay.includes('YOUR_SUBDOMAIN')) {
      showStatus('Укажите рабочий URL вашего Cloudflare Worker.', 'err');
      return;
    }

    localStorage.setItem('swift_relay_url', relay);
    showStatus('Отправляем настройки на часы...', 'info');

    try {
      const res = await fetch(relay + '/api/pair/' + encodeURIComponent(code) + '/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, model, replyStyle })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        showStatus('Готово! Часы автоматически получат ключ в течение 3 секунд.', 'ok');
      } else {
        showStatus('Ошибка релея: ' + (data.error || ('HTTP ' + res.status)), 'err');
      }
    } catch (e) {
      showStatus('Не удалось связаться с релеем: ' + e.message, 'err');
    }
  });
})();
