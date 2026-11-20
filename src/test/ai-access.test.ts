import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertAiAccess } from "@/lib/server/ai-access";

vi.mock("@/lib/server/access", () => ({ assertPlanAccess: vi.fn() }));
import { assertPlanAccess } from "@/lib/server/access";

beforeEach(() => vi.resetAllMocks());

function client(data: string | null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc, supabase: { rpc } as unknown as SupabaseClient<Database> };
}

describe("shared AI access", () => {
  it("consumes the authenticated atomic allowance before allowing a request", async () => {
    const { rpc, supabase } = client("ok");
    await assertAiAccess(supabase, "member");
    expect(assertPlanAccess).toHaveBeenCalledWith(supabase, "member");
    expect(rpc).toHaveBeenCalledWith("consume_ai_allowance");
  });

  it.each(["minute", "day"])("blocks exhausted %s allowance", async (reason) => {
    await expect(assertAiAccess(client(reason).supabase, "member")).rejects.toThrow(/AI/);
  });

  it("fails closed if counter storage is unavailable", async () => {
    await expect(assertAiAccess(client(null, { message: "unavailable" }).supabase, "member")).rejects.toThrow(/allowance/);
  });

  it("does not consume allowance for an expired plan", async () => {
    vi.mocked(assertPlanAccess).mockRejectedValue(new Error("Your plan has ended"));
    const { rpc, supabase } = client("ok");
    await expect(assertAiAccess(supabase, "member")).rejects.toThrow(/plan has ended/);
    expect(rpc).not.toHaveBeenCalled();
  });
});