import React from "react";
import FundsListClient from "./FundsListClient";

export default function FundsListPage() {
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-4">Mutual Funds</h1>
      <FundsListClient />
    </main>
  );
}
