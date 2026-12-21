/**
 * Pass-through root layout: the <html> element lives in [locale]/layout.tsx
 * so that its lang attribute matches the page language.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return children;
}
