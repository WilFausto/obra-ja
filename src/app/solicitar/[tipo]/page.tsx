import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCities, getServiceType } from "@/lib/data/catalog";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Descreva o serviço" };

export default function NovaSolicitacaoPage({ params }: PageProps<"/solicitar/[tipo]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/solicitar" className="text-sm text-teal-800 hover:underline">
        ← Escolher outro serviço
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Carregando perguntas…</p>}>
        <FormLoader params={params} />
      </Suspense>
    </main>
  );
}

async function FormLoader({ params }: { params: PageProps<"/solicitar/[tipo]">["params"] }) {
  const { tipo } = await params;
  await connection();
  const [service, cities] = await Promise.all([getServiceType(tipo), getCities()]);
  if (!service) notFound();

  return (
    <>
      <div>
        <p className="text-sm font-medium text-teal-700">{service.specialtyName}</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{service.name}</h1>
        <p className="mt-1 text-zinc-600">
          Quanto mais detalhes, mais precisas serão as propostas. Leva cerca de 2 minutos.
        </p>
      </div>
      <RequestForm
        serviceSlug={service.slug}
        serviceName={service.name}
        questions={service.questions}
        cities={cities}
      />
    </>
  );
}
