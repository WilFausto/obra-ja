"use client";

import { useEffect } from "react";

/** Apaga rascunhos de solicitação depois que o pedido foi publicado. */
export function ClearDrafts() {
  useEffect(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("rascunho-solicitacao:")) localStorage.removeItem(key);
    }
  }, []);
  return null;
}
