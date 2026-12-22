import { CookieNotice } from "../features/Documents";
import "@fontsource-variable/onest";
import "@fontsource-variable/lora";
import "./globals.css";
import "./cover.css";
import Workspace from "../features/Workspace";
export const metadata = {
  title: "Stonary · Aether",
  icons: { icon: "/stonary.png", apple: "/stonary.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Workspace />
        <CookieNotice />
        {children}
      </body>
    </html>
  );
}
