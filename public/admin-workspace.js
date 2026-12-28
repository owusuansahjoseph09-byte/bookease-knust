// Presentation for the existing BookEase administrator workspace.
function renderAdminWorkspace({ bookings, providers, categories }) {
  const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const activeBookings = bookings.filter(booking => booking.status !== 'Cancelled');
  const serviceCount = providers.reduce((total, provider) => total + (Array.isArray(provider.services) ? provider.services.length : 0), 0);
  const stats = [
    ['Listed providers', providers.length, 'providers', 'emerald'],
    ['Active bookings', activeBookings.length, 'bookings', 'blue'],
    ['Services listed', serviceCount, 'services', 'violet'],
    ['Categories', categories.length, 'categories', 'amber']
  ];
  const nav = [
    ['#admin', 'Overview'], ['#admin-providers', 'Providers & services'],
    ['#admin-bookings', 'Bookings'], ['#admin-messages', 'Contact messages'], ['#admin-data', 'Database']
  ];
  const bookingRows = activeBookings.slice(0, 6).map(booking => `<tr>
    <td><strong>${escapeText(booking.student_name)}</strong><small>${escapeText(booking.reference)}</small></td>
    <td>${escapeText(booking.service_name)}<small>${escapeText(booking.provider_name || booking.provider?.name || 'Provider')}</small></td>
    <td>${escapeText(booking.date)}<small>${escapeText(booking.time)}</small></td>
    <td><span class="admin-status">${escapeText(booking.status)}</span></td>
  </tr>`).join('');
  const providerRows = providers.slice(0, 6).map(provider => `<div class="admin-provider-row">
    <img class="workspace-provider-photo" src="${escapeText(providerPhoto(provider))}" alt="" loading="lazy" decoding="async">
    <span><strong>${escapeText(provider.name)}</strong><small>${escapeText(provider.category)} · ${escapeText(provider.location)}</small></span>
    <span class="admin-status">Listed</span>
  </div>`).join('');
  return `<div class="admin-page workspace-overview">
    <aside class="admin-side"><a class="brand" href="#home"><span class="brand-icon"><img class="brand-crest" src="knust-crest-mark.png" alt="KNUST crest"></span><span>Book<span class="brand-accent">Ease</span></span></a>
      <p class="admin-side-label">Workspace</p>
      <nav aria-label="Admin workspace">${nav.map(([href, label]) => `<a class="admin-nav ${href === '#admin' ? 'active' : ''}" href="${href}" ${href === '#admin' ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
      <div class="admin-side-bottom"><span class="admin-avatar">K</span><span>KNUST administrator<small>BookEase workspace</small></span></div>
    </aside>
    <section class="admin-main"><div class="admin-top"><div><h1>Workspace overview</h1><p class="workspace-date">${new Date().toLocaleDateString('en-GH',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p></div><a class="workspace-student-link" href="#home"><span class="workspace-link-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10H6V10"/><path d="M9 20v-7h6v7"/></svg></span><span>Student site</span><svg class="workspace-link-arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></a></div>
      <div class="admin-stats">${stats.map(([label,value,icon,tone]) => adminStat(label,value,'Current records',icon,tone)).join('')}</div>
      <div class="admin-columns"><section class="admin-card"><div class="admin-card-head"><div><h2>Recent bookings</h2><p>Appointments across providers</p></div><a class="text-link" href="#admin-bookings">View all →</a></div>
      ${bookingRows ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Student</th><th>Service</th><th>Date & time</th><th>Status</th></tr></thead><tbody>${bookingRows}</tbody></table></div>` : '<p class="workspace-empty">No bookings to show yet.</p>'}</section>
      <section class="admin-card"><div class="admin-card-head"><div><h2>Provider directory</h2><p>Listings available to students</p></div><a class="text-link" href="#admin-providers">Manage →</a></div>
      ${providerRows || '<p class="workspace-empty">No providers to show yet.</p>'}</section></div>
      <div class="workspace-shortcuts"><a href="#admin-messages">Contact messages →</a><a href="#admin-data">Browse database →</a></div>
    </section>
  </div>`;
}
