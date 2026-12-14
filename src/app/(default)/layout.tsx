import { DocumentShell, sharedMetadata } from "@/components/document-shell";
import { DEFAULT_LOCALE } from "@/i18n/locales";

export const metadata = sharedMetadata;

export default function DefaultRootLayout({
  children,
}: LayoutProps<"/">) {
  return <DocumentShell lang={DEFAULT_LOCALE}>{children}</DocumentShell>;
}
