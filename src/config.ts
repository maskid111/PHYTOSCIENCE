import data from './data/store.json' with { type: 'json' };

/** 0803..., 234803... and +234 803... all become 234803... */
const digits = (s: string) => s.replace(/\D/g, '').replace(/^(?:234)?0?/, '234');

/** Store details used across the site. Edited in the admin panel, saved in data/store.json. */
export const store = {
  name: 'Phytoscience Stem Cell Therapy',
  shortName: 'Phytoscience',
  /** International format, digits only. All orders and enquiries go here. */
  whatsapp: digits(data.whatsapp),
  phone: `+${digits(data.phone)}`,
  phoneDisplay: data.phone,
  email: data.email,
  /** While false, search engines are asked not to list the site. */
  launched: data.launched,
};
