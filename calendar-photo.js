// Print each month on the photographed calendar face in the photo's perspective.
function calendarPhoto(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const shortMonth = date.toLocaleString('en', { month: 'short' });
  const now = new Date();
  const today = year === now.getFullYear() && month === now.getMonth() ? now.getDate() : 0;
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const labels = weekdays.map((day, col) => `<text x="${326 + col * 56}" y="105" font-size="19" opacity=".75">${day}</text>`).join('');
  const rules = Array.from({ length: 6 }, (_, row) => `<path d="M305 ${121 + row * 54}H712" stroke="#aeb5b7" stroke-opacity=".15" stroke-width="1.5"/>`).join('');
  const days = Array.from({ length: count }, (_, index) => {
    const day = index + 1;
    const cell = day - 1 + offset;
    const x = 326 + (cell % 7) * 56;
    const y = 158 + Math.floor(cell / 7) * 54;
    const isToday = day === today;
    return `${isToday ? `<circle cx="${x}" cy="${y - 10}" r="23" fill="#277c75" fill-opacity=".92"/>` : ''}<text x="${x}" y="${y}" font-size="27"${isToday ? ' fill="#fff" font-weight="700"' : ''}>${day}</text>`;
  }).join('');
  return `<svg class="month-photo-art" viewBox="0 0 960 1280" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <image href="images/knust-calendar-plate.png" width="960" height="1280"/>
    <g transform="matrix(1 -.18 .11 1 210 424)" fill="#aeb3b4" font-family="Arial, sans-serif">
      <text x="62" y="205" font-size="84" font-weight="700">${shortMonth}</text>
      <text x="72" y="423" font-size="34">${year}</text>
      <g text-anchor="middle">${rules}${labels}${days}</g>
    </g>
  </svg>`;
}
