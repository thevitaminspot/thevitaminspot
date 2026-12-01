export const metadata = {
  title: "Webmail",
  robots: { index: false, follow: false },
};

export const instant = false;

export default function MailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
