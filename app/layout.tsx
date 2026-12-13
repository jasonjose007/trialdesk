import Link from "next/link";
import "@fontsource-variable/inter";
import "./style.css";
import { Dumbbell, UserRound } from "lucide-react";
export const metadata = { title: "TrialDesk • Gym trials" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <nav>
            <Link className="brand" href="/">
              <b>
                <Dumbbell />
              </b>
              TrialDesk
            </Link>
            <Link href="/staff">
              <UserRound size={17} />
              Staff portal
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
