import { Landing } from "@/landing/Landing";
import { accountsOn } from "@/lib/accounts";

export default function Page() {
  return <Landing accounts={accountsOn()} />;
}
