import "@fontsource-variable/inter";
import type { ReactNode } from "react";
import "./styles.css";
export const metadata = {
  title: "AquaCart | Operations",
  description: "AquaCart order, dealer and service management.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
