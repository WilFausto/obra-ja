import { NextResponse, type NextRequest } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Clique em anúncio: registra o clique (base para cobrança por clique) e
 * leva ao site do parceiro. Só segue para endereços https.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/anuncio/[id]">) {
  const { id } = await ctx.params;
  const home = new URL("/", request.url);
  if (!UUID.test(id)) return NextResponse.redirect(home);

  const db = createPublicClient();
  const { data: campaign } = await db.from("ad_campaigns").select("target_url").eq("id", id).maybeSingle();
  if (!campaign) return NextResponse.redirect(home);

  const { error } = await db.from("ad_clicks").insert({ campaign_id: id });
  if (error) console.error("Falha ao registrar clique", error.message);

  try {
    const target = new URL(campaign.target_url);
    if (target.protocol !== "https:") return NextResponse.redirect(home);
    return NextResponse.redirect(target);
  } catch {
    return NextResponse.redirect(home);
  }
}
