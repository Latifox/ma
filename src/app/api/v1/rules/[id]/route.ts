import { withApi } from "@/lib/api/with-api";
import { Problems } from "@/lib/api/problem";
import { RuleRepository } from "@/lib/repositories/rule-repository";

interface RouteParams {
  id: string;
}

export const GET = withApi<RouteParams>("rule.read", async ({ ctx, db, params }) => {
  const rule = await RuleRepository.findById(ctx, db, params.id);
  if (!rule) return Problems.notFound("Rule not found.");
  return Response.json(rule);
});
