import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCities, getServiceType } from "@/lib/data/catalog";
import { getProviderProfile } from "@/lib/data/providers";
import { Notice } from "@/components/form";
import { RequestForm } from "./request-form";
import { Loading, Page, PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Descreva o serviço" };

export default function NovaSolicitacaoPage({ params, searchParams }: PageProps<"/solicitar/[tipo]">) {
  return (
    <Page narrow>
      <Suspense fallback={<Loading>Carregando perguntas…</Loading>}>
        <FormLoader params={params} searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

type Props = PageProps<"/solicitar/[tipo]">;

async function FormLoader({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ tipo }, sp] = await Promise.all([params, searchParams]);
  await connection();
  const para = Array.isArray(sp.para) ? sp.para[0] : sp.para;
  const [service, cities, invited] = await Promise.all([
    getServiceType(tipo),
    getCities(),
    para ? getProviderProfile(para) : Promise.resolve(null),
  ]);
  if (!service) notFound();
  // Convite direto só vale se o profissional atende este serviço.
  const provider = invited?.specialties.some((s) => s.id === service.specialtyId) ? invited : null;

  return (
    <>
      <PageHeader
        back={provider ? { href: `/profissionais/${provider.id}`, label: "Voltar ao perfil" } : { href: "/solicitar", label: "Escolher outro serviço" }}
        eyebrow={service.specialtyName}
        title={service.name}
        description="Quanto mais detalhes, mais precisas serão as propostas. Leva cerca de 2 minutos."
      />
      {provider ? (
        <Notice>
          <p>
            Pedido direto para <strong>{provider.businessName || provider.name}</strong>. Só este profissional vai ver.
          </p>
          <Link href={`/solicitar/${service.slug}`} className="inline-flex min-h-touch items-center font-semibold underline">
            Prefiro enviar para todos da região
          </Link>
        </Notice>
      ) : para ? (
        <Notice tone="warning">
          Esse profissional não atende este serviço. O pedido vai para todos os profissionais compatíveis da região.
        </Notice>
      ) : null}
      <RequestForm
        serviceSlug={service.slug}
        serviceName={service.name}
        questions={service.questions}
        cities={cities}
        invitedProviderId={provider?.id}
        defaultCityId={provider && provider.cities.length === 1 ? cities.find((c) => c.name === provider.cities[0])?.id : undefined}
      />
    </>
  );
}
