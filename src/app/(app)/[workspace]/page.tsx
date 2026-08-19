import { notFound } from "next/navigation";

import { workspaceModuleByPath } from "@/config/workspace-routes";
import { VeloraWorkspacePage } from "@/features/app/components/velora-workspace-page";

export default async function WorkspaceRoute({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const initialModule = workspaceModuleByPath[workspace];

  if (!initialModule) notFound();

  return <VeloraWorkspacePage initialModule={initialModule} />;
}
