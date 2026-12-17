import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCities, getServiceType } from "@/lib/data/catalog";
import { getProviderProfile } from "@/lib/data/providers";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Descreva o serviço" };

export default function NovaSolicitacaoPage({ params, searchParams }: PageProps<"/solicitar/[tipo]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/solicitar" className="text-sm text-teal-800 hover:underline">
        ← Escolher outro serviço
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Carregando perguntas…</p>}>
        <FormLoader params={params} searchParams={searchParams} />
      </Suspense>
    </main>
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
      <div>
        <p className="text-sm font-medium text-teal-700">{service.specialtyName}</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{service.name}</h1>
        <p className="mt-1 text-zinc-600">
          Quanto mais detalhes, mais precisas serão as propostas. Leva cerca de 2 minutos.
        </p>
      </div>
      {provider ? (
        <p className="rounded-xl bg-teal-50 px-4 py-3 text-teal-900">
          Pedido direto para <strong>{provider.businessName || provider.name}</strong>. Só este profissional vai ver.{" "}
          <Link href={`/solicitar/${service.slug}`} className="underline">
            Enviar para todos da região
          </Link>
        </p>
      ) : para ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-900">
          Esse profissional não atende este serviço. O pedido vai para todos os profissionais compatíveis da região.
        </p>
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
