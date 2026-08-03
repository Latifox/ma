// Synthetic data for preview/local environments (architecture doc:
// "Preview environments use synthetic data and isolated ephemeral
// databases"). Reuses the same registration path the app itself uses
// (hashPassword + bootstrapOrganizationAndWorkspace) rather than inserting
// rows by hand, so seeded data always matches the real invariants (RLS
// tenant scoping, system-role permissions). No real credentials, no real
// tenant data — safe to throw away and recreate on every preview boot.
import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth/password";
import { bootstrapOrganizationAndWorkspace } from "../src/lib/workspace-seed";

const DEMO_EMAIL = "demo@maxpertise.preview";
const DEMO_PASSWORD = "preview-only-not-a-real-secret";

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) {
    console.log(JSON.stringify({ msg: "seed_skipped_already_present", email: DEMO_EMAIL }));
    return;
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      passwordHash,
      displayName: "Demo Analyst",
    },
  });

  const { workspace, ownerRole } = await bootstrapOrganizationAndWorkspace({
    organizationName: "Synthetic Demo Org",
    workspaceName: "Synthetic Demo Workspace",
    workspaceSlug: "demo",
    ownerUserId: user.id,
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { defaultWorkspaceId: workspace.id },
  });

  console.log(
    JSON.stringify({
      msg: "seed_complete",
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      workspaceSlug: workspace.slug,
      role: ownerRole.key,
    })
  );
}

main()
  .catch((err) => {
    console.error(JSON.stringify({ msg: "seed_failed", error: String(err) }));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
