"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-1.5 rounded border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100"
    >
      <Printer className="h-4 w-4" />
      Imprimir o guardar PDF
    </button>
  );
}
