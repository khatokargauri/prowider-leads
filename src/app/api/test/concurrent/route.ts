import { NextResponse } from "next/server";

export async function POST() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  // Use timestamp to guarantee unique phone numbers on every run
  // This prevents 409 duplicate errors from previous test runs
  const timestamp = Date.now();

  const requests = Array.from({ length: 10 }, (_, i) => ({
    name: `Concurrent User ${i + 1}`,
    phone: `${timestamp + i}`.slice(-10),
    city: "TestCity",
    description: "Concurrency test lead",
    serviceTypeId: "1",
  }));

  console.log(`🚀 Firing ${requests.length} simultaneous requests...`);
  console.log(`📱 Sample phone: ${requests[0].phone}`); // confirm uniqueness

  const results = await Promise.all(
    requests.map(async (body, i) => {
      try {
        const res = await fetch(`${baseUrl}/api/leads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        return { index: i + 1, status: res.status, data };
      } catch (err) {
        return { index: i + 1, status: 500, error: String(err) };
      }
    }),
  );

  const successes = results.filter((r) => r.status === 201);
  const failures = results.filter((r) => r.status !== 201);

  console.log(`✅ Successes: ${successes.length}`);
  console.log(`❌ Failures: ${failures.length}`);

  return NextResponse.json({
    summary: {
      total: requests.length,
      successes: successes.length,
      failures: failures.length,
    },
    results,
  });
}
