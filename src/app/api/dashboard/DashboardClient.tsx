// src/app/dashboard/DashboardClient.tsx
"use client";

import React, { useState, useEffect } from "react";

type Lead = {
  id: number;
  name: string;
  phone: string;
  serviceTypeId: number;
  createdAt: string;
};

type Assignment = {
  id: number;
  leadId: number;
  providerId: number;
  createdAt: string;
  lead: Lead;
};

type Provider = {
  id: number;
  name: string;
  monthlyQuota: number;
  usedQuota: number;
  assignments: Assignment[];
};

export default function DashboardClient({
  initialProviders,
}: {
  initialProviders: Provider[];
}) {
  // Use state initialized with server data
  const [providers, setProviders] = useState<Provider[]>(initialProviders);

  // Poll the API route every 3 seconds
  useEffect(() => {
    const fetchLatestData = async () => {
      try {
        const response = await fetch("/api/dashboard");
        if (response.ok) {
          const data = await response.json();
          setProviders(data);
        }
      } catch (error) {
        console.error("Error polling dashboard data:", error);
      }
    };

    const interval = setInterval(fetchLatestData, 3000);

    // Clean up interval when component unmounts
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
      {providers.map((provider) => {
        const remainingQuota = provider.monthlyQuota - provider.usedQuota;

        return (
          <div
            key={provider.id}
            style={{
              border: "1px solid #ccc",
              borderRadius: "8px",
              padding: "20px",
              backgroundColor: "#f9f9f9",
            }}
          >
            <h2 style={{ margin: "0 0 10px 0", color: "#333" }}>
              {provider.name}{" "}
              <span style={{ fontSize: "14px", color: "#666" }}>
                (ID: {provider.id})
              </span>
            </h2>

            {/* Quota Summary Grid */}
            <div
              style={{
                display: "flex",
                gap: "20px",
                marginBottom: "15px",
                fontSize: "14px",
              }}
            >
              <div>
                <strong>Monthly Quota:</strong> {provider.monthlyQuota}
              </div>
              <div>
                <strong>Used Quota:</strong> {provider.usedQuota}
              </div>
              <div style={{ color: remainingQuota <= 0 ? "red" : "green" }}>
                <strong>Remaining Quota:</strong> {remainingQuota}
              </div>
            </div>

            {/* Assigned Leads Sub-Table */}
            <h3 style={{ fontSize: "16px", margin: "15px 0 5px 0" }}>
              Assigned Leads
            </h3>
            {provider.assignments.length === 0 ? (
              <p
                style={{
                  fontStyle: "italic",
                  color: "#777",
                  fontSize: "14px",
                  margin: 0,
                }}
              >
                No leads assigned yet.
              </p>
            ) : (
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "14px",
                  marginTop: "5px",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#eaeaea", textAlign: "left" }}>
                    <th style={{ padding: "8px", border: "1px solid #ddd" }}>
                      Lead ID
                    </th>
                    <th style={{ padding: "8px", border: "1px solid #ddd" }}>
                      Customer Name
                    </th>
                    <th style={{ padding: "8px", border: "1px solid #ddd" }}>
                      Phone
                    </th>
                    <th style={{ padding: "8px", border: "1px solid #ddd" }}>
                      Service ID
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {provider.assignments.map((assignment) => (
                    <tr key={assignment.id}>
                      <td style={{ padding: "8px", border: "1px solid #ddd" }}>
                        {assignment.lead.id}
                      </td>
                      <td style={{ padding: "8px", border: "1px solid #ddd" }}>
                        {assignment.lead.name}
                      </td>
                      <td style={{ padding: "8px", border: "1px solid #ddd" }}>
                        {assignment.lead.phone}
                      </td>
                      <td style={{ padding: "8px", border: "1px solid #ddd" }}>
                        {assignment.lead.serviceTypeId}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </div>
  );
}
