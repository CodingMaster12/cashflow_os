import { Bar } from "@/components/Bar";
import { StageLine } from "@/components/StageLine";
import { getWorkspace } from "@/lib/api";

export default async function Layout({ children }: LayoutProps<"/app">) {
  await getWorkspace(); // Sends people without a workspace to the four questions.
  return <><Bar /><StageLine />{children}</>;
}
