import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ─── Step 1: Create Service Types ──────────────────────────
  // upsert = insert if not exists, update if exists
  // This makes the seed script safe to run multiple times
  const service1 = await prisma.serviceType.upsert({
    where: { name: "Service 1" },
    update: {},
    create: { name: "Service 1" },
  });

  const service2 = await prisma.serviceType.upsert({
    where: { name: "Service 2" },
    update: {},
    create: { name: "Service 2" },
  });

  const service3 = await prisma.serviceType.upsert({
    where: { name: "Service 3" },
    update: {},
    create: { name: "Service 3" },
  });

  console.log("✅ Service types created:", service1.name, service2.name, service3.name);

  // ─── Step 2: Create 8 Providers ────────────────────────────
  // monthlyQuota = 10 (as per assignment)
  // usedQuota = 0 (fresh start)
  const providerNames = [
    "Provider 1",
    "Provider 2",
    "Provider 3",
    "Provider 4",
    "Provider 5",
    "Provider 6",
    "Provider 7",
    "Provider 8",
  ];

  const providers: { id: number; name: string; monthlyQuota: number; usedQuota: number }[] = [];

  for (const name of providerNames) {
    const provider = await prisma.provider.upsert({
      where: { name },
      update: {},
      create: {
        name,
        monthlyQuota: 10,
        usedQuota: 0,
      },
    });
    providers.push(provider);
  }

  console.log(`✅ ${providers.length} providers created`);

  // Helper: get provider by 1-based number
  // providers[0] = Provider 1, providers[4] = Provider 5, etc.
  const p = (n: number) => providers[n - 1];

  // ─── Step 3: Create Mandatory Rules ────────────────────────
  //
  // The business rules from the assignment:
  //   Service 1 → Provider 1 always gets it
  //   Service 2 → Provider 5 always gets it
  //   Service 3 → Provider 1 AND Provider 4 always get it
  //
  // We store these in the DB so the allocation engine
  // can read them at runtime instead of hardcoding in JS

  const mandatoryRules = [
    { serviceTypeId: service1.id, providerId: p(1).id },
    { serviceTypeId: service2.id, providerId: p(5).id },
    { serviceTypeId: service3.id, providerId: p(1).id },
    { serviceTypeId: service3.id, providerId: p(4).id },
  ];

  for (const rule of mandatoryRules) {
    await prisma.mandatoryRule.upsert({
      where: {
        serviceTypeId_providerId: {
          serviceTypeId: rule.serviceTypeId,
          providerId: rule.providerId,
        },
      },
      update: {},
      create: rule,
    });
  }

  console.log("✅ Mandatory rules created");

  // ─── Step 4: Create Round Robin State ──────────────────────
  //
  // One row per service type.
  // currentIndex = 0 means "start from the first provider in the pool"
  //
  // Pool definitions (providers NOT in mandatory list for that service):
  //   Service 1 pool → Providers 2, 3, 4
  //   Service 2 pool → Providers 6, 7, 8
  //   Service 3 pool → Providers 2, 3, 5, 6, 7, 8
  //
  // We don't store the pool here — the allocation engine
  // builds it dynamically. We only store the pointer (currentIndex).

  for (const service of [service1, service2, service3]) {
    await prisma.roundRobinState.upsert({
      where: { serviceTypeId: service.id },
      update: {},
      create: {
        serviceTypeId: service.id,
        currentIndex: 0,
      },
    });
  }

  console.log("✅ Round robin state initialised");

  // ─── Summary ───────────────────────────────────────────────
  console.log("\n🎉 Seed complete! Summary:");
  console.log("   Service types : 3");
  console.log("   Providers     : 8");
  console.log("   Mandatory rules:");
  console.log("     Service 1 → Provider 1");
  console.log("     Service 2 → Provider 5");
  console.log("     Service 3 → Provider 1, Provider 4");
  console.log("   Round robin state: initialised at index 0 for all services");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });