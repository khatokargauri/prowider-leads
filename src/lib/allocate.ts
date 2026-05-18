import { prisma } from "@/lib/prisma";

export async function allocateLead(leadId: number, serviceTypeId: number) {
  // ─── OPTIMIZATION: Load static data outside the lock/transaction ───
  // This takes the load off Neon's connection queue.
  const [mandatoryRules, allProviders] = await Promise.all([
    prisma.mandatoryRule.findMany({
      where: { serviceTypeId },
      include: { provider: true },
    }),
    prisma.provider.findMany({
      orderBy: { id: "asc" },
    }),
  ]);

  // Now open the transaction only for the critical atomic updates
  await prisma.$transaction(
    async (tx) => {
      // Step 1: Lock the row quickly
      await tx.$queryRaw`
      SELECT id FROM "RoundRobinState"
      WHERE "serviceTypeId" = ${serviceTypeId}
      FOR UPDATE
    `;

      // Step 2: Load current round-robin state
      const rrState = await tx.roundRobinState.findUnique({
        where: { serviceTypeId },
      });

      if (!rrState) {
        throw new Error(
          `No RoundRobinState found for service ${serviceTypeId}`,
        );
      }

      // Step 5: Build the mandatory provider list
      const mandatoryProviderIds = new Set(
        mandatoryRules.map((r) => r.providerId),
      );

      const assignedProviderIds: number[] = [];

      for (const rule of mandatoryRules) {
        const provider = allProviders.find((p) => p.id === rule.providerId);
        if (!provider) continue;

        if (provider.usedQuota >= provider.monthlyQuota) {
          console.log(
            `⚠️ Mandatory provider ${provider.name} quota full, skipping`,
          );
          continue;
        }

        assignedProviderIds.push(provider.id);
      }

      // Step 6: Build the round-robin pool
      const pool = allProviders.filter(
        (p) =>
          !mandatoryProviderIds.has(p.id) &&
          !assignedProviderIds.includes(p.id) &&
          p.usedQuota < p.monthlyQuota,
      );

      // Step 7: How many slots remain for round-robin?
      const totalNeeded = 3;
      const slotsForRoundRobin = totalNeeded - assignedProviderIds.length;

      // Step 8: Pick from pool using round-robin
      let currentIndex = rrState.currentIndex;
      let newIndex = currentIndex;

      for (let i = 0; i < slotsForRoundRobin; i++) {
        if (pool.length === 0) {
          console.log("⚠️ Pool exhausted — not enough providers with quota");
          break;
        }

        const pickIndex = newIndex % pool.length;
        const picked = pool[pickIndex];

        newIndex = pickIndex + 1;
        assignedProviderIds.push(picked.id);
        pool.splice(pickIndex, 1);
      }

      // Step 9: Save updated round-robin index
      await tx.roundRobinState.update({
        where: { serviceTypeId },
        data: { currentIndex: newIndex },
      });

      // Step 10: Create assignment records and update quotas atomically
      if (assignedProviderIds.length > 0) {
        await tx.assignment.createMany({
          data: assignedProviderIds.map((providerId) => ({
            leadId,
            providerId,
          })),
          skipDuplicates: true,
        });

        await tx.provider.updateMany({
          where: { id: { in: assignedProviderIds } },
          data: { usedQuota: { increment: 1 } },
        });
      }

      console.log(
        `✅ Lead ${leadId} assigned to provider IDs: ${assignedProviderIds.join(", ")}`,
      );
    },
    {
      maxWait: 20000,
      timeout: 35000, // Extended safety buffer for pooled serverless environments
    },
  );
}
