// src/app/dashboard/page.tsx
import React from "react";
import { prisma } from "@/lib/prisma";
import DashboardClient from "../api/dashboard/DashboardClient";

// Force dynamic rendering so server components pull fresh data on initial load
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  // Fetch initial data on the server
  const providers = await prisma.provider.findMany({
    include: {
      assignments: {
        include: {
          lead: true,
        },
      },
    },
    orderBy: {
      id: "asc",
    },
  });

  return (
    <div style={{ padding: "20px", fontFamily: "sans-serif" }}>
      <h1 style={{ marginBottom: "20px" }}>
        Prowider Mini Lead Distribution Dashboard
      </h1>
      {/* Pass initial data to a client component that will later handle polling */}
      <DashboardClient
        initialProviders={JSON.parse(JSON.stringify(providers))}
      />
    </div>
  );
}
