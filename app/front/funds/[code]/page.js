import React from "react";
import FundDetailClient from "./FundDetailClient"; // client component

export default async function FundDetailPage({ params }) {
  const { code } = await params;

  if (!code) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Invalid fund code</h1>
      </main>
    );
  }

  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-4">Fund Detail</h1>
      <FundDetailClient code={code} />
    </main>
  );
}
