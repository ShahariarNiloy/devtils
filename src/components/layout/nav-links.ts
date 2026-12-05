/**
 * The site's navigation links, in one order for every page: the header on
 * wide screens and the mobile menu both render this list.
 */
export interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { href: "/tools", label: "Tools" },
  { href: "/tools/category", label: "Categories" },
  { href: "/blog", label: "Blog" },
  { href: "/changelog", label: "Changelog" },
  { href: "/faq", label: "FAQ" },
];
