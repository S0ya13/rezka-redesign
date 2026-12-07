// Same settings as the in-page «Настройки расширения» dialog (app/core.js), stored in chrome.storage.sync.
const $ = (id) => document.getElementById(id);
const status = $('status');
chrome.storage.sync.get({ omdbKey: '', theaterDefault: false, preview: true }).then((s) => {
  $('key').value = s.omdbKey; $('theater').checked = s.theaterDefault; $('preview').checked = s.preview;
});
let checked = null; // clicking «Проверить» also blurs the field (change): check each value once
const check = async () => {
  const v = $('key').value.trim();
  if (v === checked) return;
  checked = v;
  await chrome.storage.sync.set({ omdbKey: v });
  if (!v) { status.textContent = 'Ключ не указан.'; return; }
  status.textContent = 'Проверяем…';
  try {
    const r = await (await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(v)}&i=tt0903747`)).json();
    if (r.Response === 'True') chrome.storage.local.remove('omdbBad'); // forget an earlier rejection of this key
    status.textContent = r.Response === 'True' ? 'Ключ работает.' : 'Ключ не принят: ' + (r.Error || 'ошибка OMDb') + '.';
  } catch { checked = null; status.textContent = 'OMDb не отвечает.'; }
};
$('key').addEventListener('change', check);
$('check').addEventListener('click', check);
$('theater').addEventListener('change', (e) => chrome.storage.sync.set({ theaterDefault: e.target.checked }));
$('preview').addEventListener('change', (e) => chrome.storage.sync.set({ preview: e.target.checked }));
