// Abby answers only from what a provider has entered: their services, areas,
// availability, bio, years of experience and catalogue prices. When the answer
// is not there, she points the homeowner to WhatsApp or phone.

const STOP = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'are', 'can', 'will', 'this', 'that',
  'have', 'has', 'what', 'how', 'much', 'does', 'do', 'is', 'it', 'me', 'my', 'our',
  'job', 'need', 'want', 'please', 'from', 'about', 'there', 'their', 'any', 'some',
]);

export function keywords(text) {
  return (text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

const money = (n) => `R${Number(n).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;

// Returns { text, contact } where contact = true means show WhatsApp and phone.
export function askAbby(question, p, catalogue = []) {
  const q = (question || '').trim().toLowerCase();
  const name = p.business_name || 'This provider';
  const unavailable = (topic) => ({
    text: `${name} has not shared ${topic} yet. Please ask them directly on WhatsApp or by phone.`,
    contact: true,
  });

  if (!q) return { text: 'Ask me about prices, availability, areas or services.', contact: false };

  const qw = keywords(q);
  const has = (re) => re.test(q);

  if (has(/\b(price|prices|pricing|cost|costs|how much|rate|rates|charge|charges|fee|fees)\b/)) {
    if (!catalogue.length) return unavailable('its prices');
    const hits = catalogue.filter((i) => keywords(i.name).some((w) => qw.includes(w)));
    const list = hits.length ? hits : catalogue;
    const lines = list
      .slice(0, 10)
      .map((i) => `${i.name}: ${money(i.unit_price_zar)}${i.unit ? ` per ${i.unit}` : ''}`);
    const intro = hits.length
      ? `${name}'s prices for that:`
      : `I could not find that exact item. ${name}'s price list:`;
    return {
      text: `${intro}\n${lines.join('\n')}\nFinal prices depend on the job, so ask for a quote for your exact work.`,
      contact: false,
    };
  }

  if (has(/\b(available|availability|when|today|tomorrow|weekend|this week|next week|soon|urgent|emergency|now|start)\b/)) {
    return p.availability ? { text: `${name} says: ${p.availability}`, contact: false } : unavailable('its availability');
  }

  if (has(/\b(area|areas|where|location|town|suburb|travel|come to|near|cover)\b/)) {
    return p.service_areas?.length
      ? { text: `${name} works in: ${p.service_areas.join(', ')}.`, contact: false }
      : unavailable('its service areas');
  }

  const services = p.services || [];
  const matched = services.filter((s) => keywords(s).some((w) => qw.includes(w)));
  if (matched.length) {
    return { text: `Yes, ${name} lists: ${matched.join(', ')}.`, contact: false };
  }
  if (has(/\b(do you|can you|offer|services?|provide|specialise|specialize|handle|work on|fix|install|repair)\b/)) {
    return services.length
      ? { text: `${name} offers: ${services.join(', ')}.`, contact: false }
      : unavailable('its services');
  }

  if (has(/\b(experience|years|qualified|qualification|about|who are|background)\b/)) {
    const parts = [];
    if (p.years_experience) parts.push(`${p.years_experience} years of experience`);
    if (p.bio) parts.push(p.bio);
    return parts.length ? { text: parts.join('. '), contact: false } : unavailable('more about its work');
  }

  return {
    text: `Sorry, I can't answer that from ${name}'s listing. Please ask them directly on WhatsApp or by phone.`,
    contact: true,
  };
}

// Drafts a quote from the catalogue items that match the job. The provider reviews and edits it.
export function draftQuote(request, catalogue = []) {
  const want = new Set(keywords(`${request.category} ${request.description}`));
  const hits = catalogue.filter((i) => keywords(i.name).some((w) => want.has(w)));
  if (!hits.length) {
    return {
      total: 0,
      text: '',
      found: false,
    };
  }
  const total = hits.reduce((sum, i) => sum + Number(i.unit_price_zar), 0);
  const lines = hits
    .map((i) => `- ${i.name}${i.unit ? ` (${i.unit})` : ''}: ${money(i.unit_price_zar)}`)
    .join('\n');
  return {
    total,
    text: `Abby's draft from your catalogue:\n${lines}`,
    found: true,
  };
}

// Reads a simple catalogue file: one item per line, name,price,unit. No commas inside names.
export function parseCatalogueCsv(text) {
  const rows = [];
  const skipped = [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  lines.forEach((line, idx) => {
    const [rawName = '', rawPrice = '', rawUnit = ''] = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const price = rawPrice.replace(/^R/i, '').replace(/\s/g, '');
    const amount = Number(price);
    if (idx === 0 && price !== '' && Number.isNaN(amount)) return; // header row
    if (!rawName || price === '' || Number.isNaN(amount) || amount < 0) {
      skipped.push(idx + 1);
      return;
    }
    rows.push({ name: rawName.slice(0, 200), unit_price_zar: amount, unit: rawUnit.slice(0, 30) });
  });
  return { rows: rows.slice(0, 300), skipped };
}
