import { describe, expect, it } from "vitest";
import { normalize, searchCatalog, type SearchableService } from "./search";

const services: SearchableService[] = [
  { slug: "reparo-hidraulico", name: "Reparo hidráulico", specialtySlug: "encanador", specialtyName: "Encanador" },
  { slug: "instalacao-reparo-eletrico", name: "Instalação ou reparo elétrico", specialtySlug: "eletricista", specialtyName: "Eletricista" },
  { slug: "pintura", name: "Pintura", specialtySlug: "pintor", specialtyName: "Pintor" },
  { slug: "instalacao-revestimento", name: "Instalação de revestimento", specialtySlug: "azulejista", specialtyName: "Azulejista" },
];

describe("busca por texto", () => {
  it("ignora acentos e maiúsculas", () => {
    expect(normalize("  Elétrica  NOVA! ")).toBe("eletrica nova");
  });
  it("entende palavras do dia a dia", () => {
    expect(searchCatalog("vazamento na pia da cozinha", services).specialtySlugs[0]).toBe("encanador");
    expect(searchCatalog("trocar tomada", services).services[0].slug).toBe("instalacao-reparo-eletrico");
    expect(searchCatalog("porcelanato", services).specialtySlugs).toEqual(["azulejista"]);
  });
  it("acha pelo nome da especialidade ou do serviço", () => {
    expect(searchCatalog("pintor", services).services.map((s) => s.slug)).toEqual(["pintura"]);
    expect(searchCatalog("eletricista", services).specialtySlugs[0]).toBe("eletricista");
  });
  it("não devolve nada para texto curto ou sem relação", () => {
    expect(searchCatalog("a", services).services).toEqual([]);
    expect(searchCatalog("bolo de chocolate", services).services).toEqual([]);
  });
});
