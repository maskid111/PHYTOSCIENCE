/** 0803..., 234803... and +234 803... all become 234803... */
const digits = (s: string) => s.replace(/\D/g, '').replace(/^(?:234)?0?/, '234');

export interface RawStore { whatsapp: string; phone: string; email: string; launched?: boolean | null; footer: string; consult: string; consultButton: string }

/** Store details used across the site. Edited in the admin panel under Contact details. */
export const store = {
  name: 'Phytoscience Stem Cell Therapy',
  shortName: 'Phytoscience',
  /** International format, digits only. All orders and enquiries go here. */
  whatsapp: '',
  phone: '',
  phoneDisplay: '',
  email: '',
  /** While false, search engines are asked not to list the site. */
  launched: false,
  footer: '',
  consult: '',
  consultButton: '',
};

export function setStore(s: RawStore) {
  Object.assign(store, { whatsapp: digits(s.whatsapp), phone: `+${digits(s.phone)}`, phoneDisplay: s.phone, email: s.email, launched: s.launched === true, footer: s.footer, consult: s.consult, consultButton: s.consultButton });
}

// In the browser, start from the copy the page carries.
const carried = typeof document === 'undefined' ? null : document.getElementById('shop-data');
if (carried) setStore(JSON.parse(carried.textContent!).store);
