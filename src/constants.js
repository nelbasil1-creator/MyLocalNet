export const CATEGORIES = [
  'Home Maintenance',
  'Gardening',
  'Construction',
  'Electrical',
  'Plumbing',
  'Metalwork & Security',
  'Cleaning',
  'Automotive',
  'Hospitality & Tourism',
  'Medical Services',
  'Beauty & Wellness',
  'Legal Services',
  'Financial Services',
  'Real Estate',
  'Technology',
  'Home Furnishings',
  'Industrial Supplies',
  'Transport',
  'Waste Management',
  'Other Services',
];

export const AREAS = [
  'Tzaneen Central',
  'Nkowankowa',
  'Lenyenye',
  'Letsitele',
  'Haenertsburg',
  'Politsi',
  'Julesburg',
  'Other Tzaneen area',
];

export const TIMINGS = ['Today', 'Tomorrow', 'This week', 'Flexible'];

export const STATUS_LABELS = {
  open: 'Open',
  accepted: 'Quote accepted',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

// South African numbers: 082 123 4567 -> 27821234567
export function phoneDigits(p) {
  let d = (p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '27' + d.slice(1);
  return d;
}

export const waLink = (p) => `https://wa.me/${phoneDigits(p)}`;
export const telLink = (p) => `tel:+${phoneDigits(p)}`;

export const formatZar = (n) =>
  `R${Number(n).toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`;

export const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });

export function avg(list) {
  if (!list.length) return null;
  return list.reduce((a, b) => a + b, 0) / list.length;
}

export const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

// Provider subscription packages. Limits here mirror the database rules.
export const TIERS = {
  basic: {
    name: 'Basic',
    price: 149,
    rank: 3,
    contact: false,
    quotes: false,
    messaging: false,
    stats: false,
    abby: false,
    catalogue: false,
    photos: 2,
    features: [
      'Listing in the provider directory',
      'Your services, areas and up to 2 photos',
      'No contact buttons and no quotes: people see your listing only',
    ],
  },
  standard: {
    name: 'Standard',
    price: 349,
    rank: 2,
    contact: true,
    quotes: true,
    messaging: true,
    stats: true,
    abby: false,
    catalogue: false,
    photos: 8,
    features: [
      'Higher placement in search results',
      'WhatsApp and phone buttons, quotes and in-app messages',
      'Up to 8 photos and a fuller profile with years of experience',
      'Views and enquiry stats for the last 30 days',
    ],
  },
  pro_ai: {
    name: 'Pro+AI',
    price: 799,
    rank: 1,
    contact: true,
    quotes: true,
    messaging: true,
    stats: true,
    abby: true,
    catalogue: true,
    photos: 12,
    features: [
      'Top placement in search results',
      'Everything in Standard, plus up to 12 photos',
      "Abby, your assistant, answers common questions from the information you enter",
      'Upload your price catalogue and Abby drafts quotes from it',
    ],
  },
};

export const TIER_ORDER = ['basic', 'standard', 'pro_ai'];
export const tierOf = (t) => TIERS[t] || TIERS.basic;
