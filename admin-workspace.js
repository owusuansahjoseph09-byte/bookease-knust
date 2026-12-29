// Presentation for the existing BookEase administrator workspace.
function loadBusinessApplications() {
  const container = document.querySelector('[data-business-applications]');
  if (!container) return;
  container.innerHTML = '<p class="application-message">Loading applications…</p>';
  api('/api/admin/provider-applications').then(rows => {
    if (!container.isConnected) return;
    if (!rows.length) { container.innerHTML = '<p class="application-message">No business applications yet.</p>'; return; }
    container.innerHTML = rows.map(row => `<article class="application-entry">
      <div class="application-heading"><div><h3>${esc(row.business_name)}</h3><p>${esc(row.category)} · ${esc(row.location)}</p></div><span class="admin-status">${esc(row.status)}</span></div>
      ${row.logo ? `<img class="application-logo" src="${esc(row.logo)}" alt="${esc(row.business_name)} logo">` : '<p class="application-message">No logo submitted.</p>'}
      <p>${esc(row.about)}</p><div class="application-details"><span>${esc(row.contact_name)}</span><span>${esc(row.email)}</span><span>${esc(row.phone || '')}</span></div>
      <p><strong>${esc(row.service_name)}</strong> · ${money(row.price)}</p>
      ${row.status === 'pending' ? `<div class="application-actions"><button type="button" class="btn btn-primary" data-application-id="${esc(row.id)}" data-application-status="approved">Approve</button><button type="button" class="btn" data-application-id="${esc(row.id)}" data-application-status="rejected">Reject</button></div>` : ''}
    </article>`).join('');
    container.querySelectorAll('[data-application-id]').forEach(button => button.addEventListener('click', async () => {
      const entry = button.closest('.application-entry');
      entry.querySelectorAll('button').forEach(control => control.disabled = true);
      try {
        await api(`/api/admin/provider-applications/${encodeURIComponent(button.dataset.applicationId)}`, {method:'PATCH',body:JSON.stringify({status:button.dataset.applicationStatus})});
        if (button.dataset.applicationStatus === 'approved') {
          try {
            const listed = await api('/api/providers');
            providers.splice(0, providers.length, ...listed);
          } catch {
            if (container.isConnected) loadBusinessApplications();
            return;
          }
        }
        if (container.isConnected && location.hash === '#admin-providers') render('admin-providers');
      } catch (error) {
        if (!entry.isConnected) return;
        let message = entry.querySelector('.application-message');
        if (!message) { message = document.createElement('p'); message.className = 'application-message'; entry.append(message); }
        message.textContent = error.message;
        entry.querySelectorAll('button').forEach(control => control.disabled = false);
      }
    }));
  }).catch(error => { if (container.isConnected) container.textContent = error.message; });
}

function renderDatabaseIndex(groups) {
  return `<nav class="workspace-record-index" aria-label="Database record sections">
    ${groups.map(([name, count]) => `<button type="button" data-db-jump="${name}"><span>${name}</span><strong>${count}</strong><span aria-hidden="true">→</span></button>`).join('')}
  </nav>`;
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-db-jump]');
  if (!button) return;
  const section = [...document.querySelectorAll('[data-db-section]')].find(item => item.dataset.dbName === button.dataset.dbJump);
  if (!section) return;
  if (section.hidden) {
    const search = document.querySelector('[data-admin-database-search]');
    if (search) { search.value = ''; search.dispatchEvent(new Event('input', {bubbles:true})); }
  }
  section.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
});
function renderAdminWorkspace({ bookings, providers, categories }) {
  const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const activeBookings = bookings.filter(booking => booking.status !== 'Cancelled');
  const serviceCount = providers.reduce((total, provider) => total + (Array.isArray(provider.services) ? provider.services.length : 0), 0);
  const categoryCounts = [...providers.reduce((counts, provider) => {
    const category = provider.category || 'Other';
    counts.set(category, (counts.get(category) || 0) + 1);
    return counts;
  }, new Map())].sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const chartColors = {Barbershops:'#346bb0',Clinics:'#228577',Photography:'#7852ad',Salons:'#bd536f',Other:'#a66b18'};
  const fallbackColors = ['#346bb0','#228577','#7852ad','#bd536f','#a66b18'];
  const categoryColor = (category,index) => chartColors[category] || fallbackColors[index % fallbackColors.length];
  const chartSegments = categoryCounts.map(([category,count],index) => `<span style="flex:${count};background:${categoryColor(category,index)}" title="${escapeText(category)}: ${count}"></span>`).join('');
  const categoryRows = categoryCounts.map(([category,count],index) => `<li><span class="workspace-chart-dot" style="background:${categoryColor(category,index)}"></span><span>${escapeText(category)}</span><strong>${count}</strong></li>`).join('');
  const cancelledCount = bookings.length - activeBookings.length;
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

      <nav aria-label="Admin workspace">${nav.map(([href, label]) => `<a class="admin-nav ${href === '#admin' ? 'active' : ''}" href="${href}" ${href === '#admin' ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
      <div class="admin-side-bottom"><span class="admin-avatar" aria-hidden="true"><img src="knust-crest-mark.png" alt=""></span><span>KNUST administrator<small>BookEase workspace</small></span></div>
    </aside>
    <section class="admin-main"><div class="admin-top"><div><h1>Workspace overview</h1><p class="workspace-date">${new Date().toLocaleDateString('en-GH',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p></div><a class="workspace-student-link" href="#home"><span class="workspace-link-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10H6V10"/><path d="M9 20v-7h6v7"/></svg></span><span>Student site</span><svg class="workspace-link-arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></a></div>
      <div class="workspace-insights">
        <section class="workspace-mix" aria-labelledby="workspace-mix-title">
          <div class="workspace-insight-heading"><div><h2 id="workspace-mix-title">Provider mix</h2><p>Listings by service category</p></div><span class="workspace-insight-total"><strong>${providers.length}</strong> providers</span></div>
          ${chartSegments ? `<div class="workspace-chart" aria-hidden="true">${chartSegments}</div><ul class="workspace-chart-key">${categoryRows}</ul>` : '<p class="workspace-empty">No providers to show yet.</p>'}
          <div class="workspace-mix-footer"><strong>${serviceCount}</strong> services across <strong>${categoryCounts.length}</strong> categories</div>
        </section>
        <section class="workspace-booking-summary" aria-labelledby="workspace-bookings-title">
          <h2 id="workspace-bookings-title">Booking activity</h2>
          <div class="workspace-booking-number"><strong>${activeBookings.length}</strong><span>active</span></div>
          <div class="workspace-booking-detail"><span>Cancelled</span><strong>${cancelledCount}</strong></div>
          <a href="#admin-bookings" class="workspace-summary-link">Open bookings <span aria-hidden="true">→</span></a>
        </section>
      </div>
      <div class="admin-columns"><section class="admin-card"><div class="admin-card-head"><div><h2>Recent bookings</h2><p>Appointments across providers</p></div><a class="text-link" href="#admin-bookings">View all →</a></div>
      ${bookingRows ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Student</th><th>Service</th><th>Date & time</th><th>Status</th></tr></thead><tbody>${bookingRows}</tbody></table></div>` : '<p class="workspace-empty">No bookings to show yet.</p>'}</section>
      <section class="admin-card"><div class="admin-card-head"><div><h2>Provider directory</h2><p>Listings available to students</p></div><a class="text-link" href="#admin-providers">Manage →</a></div>
      ${providerRows || '<p class="workspace-empty">No providers to show yet.</p>'}</section></div>
      <div class="workspace-shortcuts"><a href="#admin-messages">Contact messages →</a><a href="#admin-data">Browse database →</a></div>
    </section>
  </div>`;
}
