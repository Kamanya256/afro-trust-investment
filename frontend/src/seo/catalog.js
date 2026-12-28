export const pages = {
  "/privacy": ["Privacy and Data Protection Policy", "Afro Trust Investments legal information and user obligations."],
  "/terms": ["General Terms and Conditions", "Afro Trust Investments legal information and user obligations."],
  "/account-terms": ["Account Registration and Access Agreement", "Afro Trust Investments legal information and user obligations."],
  "/cookies": ["Cookie and Browser Storage Policy", "Afro Trust Investments legal information and user obligations."],

  '/': ['Property, Construction & Business Opportunities in Uganda', 'Discover land, homes, construction suppliers, professional services, international sourcing and investment research with Afro Trust Investments.'],
  '/about': ['About Afro Trust Investments', 'Learn about our integrated property, construction, procurement and investment business ecosystem in Uganda.'],
  '/contact': ['Contact Afro Trust Investments', 'Contact our team for property, procurement, business partnerships and investment enquiries.'],
  '/properties': ['Property for Sale and Rent in Uganda', 'Explore residential, commercial and agricultural property listings in Uganda.'],
  '/brokers': ['Property Brokers in Uganda', 'Discover property brokers and explore their public profiles.'],
  '/professionals': ['Construction & Professional Services in Uganda', 'Find engineers, architects, contractors and other professional service providers.'],
  '/marketplace/suppliers': ['Business & Construction Suppliers in Uganda', 'Discover suppliers of building materials, equipment and business products.'],
  '/marketplace/products': ['Business Products & Construction Materials', 'Explore products and materials from marketplace suppliers.'],
  '/smartconnect': ['SmartConnect Business Network', 'Discover relevant suppliers and professionals for your next project.'],
  '/property-management': ['Property Management in Uganda', 'Explore rental portfolio and property management solutions.'],
  '/global-sourcing': ['Global Sourcing & International Procurement', 'Explore international suppliers and submit product sourcing enquiries.'],
  '/investments': ['Investment Opportunities & Market Research in Uganda', 'Explore sector research, investment information and business opportunities in Uganda and beyond.'],
  '/estate-tips': ['Real Estate Insights & Property Guides', 'Read property information and practical real estate guidance.'],
  '/industry-updates': ['Industry Updates & Business News', 'Explore published industry updates from Afro Trust Investments.'],
  '/newsletters': ['Business & Property Newsletters', 'Read published Afro Trust Investments newsletters.'],
  '/insights': ['Afro Trust Business Insights', 'Explore insights on property, construction and business.']
};
export const detail = /^\/(properties|brokers|professionals|marketplace\/suppliers|marketplace\/products|investment-research|investments|estate-tips)\/[^/]+$/;
export const excluded = new Set(['/estate-tips/write','/marketplace/products/new']);
export const brand = 'Afro Trust Investments';
export function siteOrigin(raw) { try { const u=new URL(raw); return u.protocol==='https:' && u.pathname==='/' && !u.search && !u.hash && !u.username && !u.password && !/^(localhost|127\.|\[|.*\.devtunnels\.ms$)/i.test(u.hostname) ? u.origin : ''; } catch {return '';} }
