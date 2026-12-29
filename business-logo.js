let pendingBusinessLogo = null;
let businessLogoNotice = '';

function businessLogoForm(application = {}) {
  const preview = application.logo ? `<img class="business-logo-preview" src="${esc(application.logo)}" alt="Current business logo">` : '';
  return `<form id="business-logo-form" class="business-logo-form">
    ${preview}<div class="field"><label for="business-logo-file">${application.logo ? 'Replace business logo' : 'Business logo'}</label>
    <input id="business-logo-file" type="file" accept="image/png,image/jpeg,image/webp" required></div>
    <button class="btn btn-primary" type="submit">Save logo</button>
    <p class="application-message" id="business-logo-message" role="status">${esc(businessLogoNotice)}</p>
  </form>`;
}

async function uploadBusinessLogo(file) {
  if (!file || !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 2 MB.');
  }
  return api('/api/provider/application/logo', {method:'POST',headers:{'Content-Type':file.type},body:file});
}

document.addEventListener('change', event => {
  const input = event.target;
  if (!input.matches('#business-signup-logo, #business-logo-file')) return;
  const file = input.files[0];
  input.setCustomValidity(file && (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) ? 'Choose a PNG, JPEG or WebP image up to 2 MB.' : '');
});
document.addEventListener('submit', event => {
  if (event.target.id === 'signup-form') {
    pendingBusinessLogo = event.target.dataset.role === 'provider' ? document.querySelector('#business-signup-logo')?.files[0] || null : null;
    businessLogoNotice = '';
  }
  if (event.target.id !== 'business-logo-form') return;
  event.preventDefault();
  const form = event.target, message = form.querySelector('#business-logo-message'), button = form.querySelector('button');
  button.disabled = true; message.textContent = 'Saving logo…';
  uploadBusinessLogo(form.querySelector('input[type=file]').files[0]).then(() => {
    businessLogoNotice = 'Logo saved.';
    if (location.hash === '#business-application') route();
  }).catch(error => { message.textContent = error.message; }).finally(() => { button.disabled = false; });
}, true);
window.addEventListener('hashchange', async () => {
  if (location.hash !== '#business-application' || !pendingBusinessLogo) return;
  const file = pendingBusinessLogo; pendingBusinessLogo = null;
  try { await uploadBusinessLogo(file); businessLogoNotice = 'Logo saved.'; }
  catch (error) { businessLogoNotice = `Your account was created. ${error.message} You can add your logo below.`; }
  if (location.hash === '#business-application') route();
});
