import { allocateLead } from "@/lib/allocate";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ─── POST /api/leads ────────────────────────────────────────────
// Receives customer form submission
// Validates input
// Prevents duplicates at DB level
// Saves lead and triggers allocation

export async function POST(request: NextRequest) {
  try {
    // Step 1: Parse the incoming JSON body
    const body = await request.json();
    const { name, phone, city, description, serviceTypeId } = body;

    // ─── Step 2: Input validation ─────────────────────────────
    // Simple English: "Make sure all fields are filled in"
    // We check every required field and return a clear error if missing
    if (!name || !phone || !city || !description || !serviceTypeId) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    // Validate phone — must be exactly 10 digits
    const phoneRegex = /^[0-9]{10}$/;
    if (!phoneRegex.test(phone)) {
      return NextResponse.json(
        { error: "Phone number must be exactly 10 digits" },
        { status: 400 }
      );
    }

    // Validate serviceTypeId is a number
    const serviceId = parseInt(serviceTypeId);
    if (isNaN(serviceId)) {
      return NextResponse.json(
        { error: "Invalid service type" },
        { status: 400 }
      );
    }

    // ─── Step 3: Check service type exists ───────────────────
    const serviceType = await prisma.serviceType.findUnique({
      where: { id: serviceId },
    });

    if (!serviceType) {
      return NextResponse.json(
        { error: "Service type not found" },
        { status: 404 }
      );
    }

    // ─── Step 4: Create the lead ──────────────────────────────
    // KEY POINT: We wrap this in a try/catch specifically for
    // the unique constraint violation (duplicate phone + service)
    //
    // If the same phone number submits the same service again,
    // PostgreSQL throws error code P2002 (unique constraint failed)
    // We catch that specific error and return a friendly message
    //
    // This works even if two requests arrive simultaneously —
    // only one INSERT will succeed, the other gets P2002
    const lead = await prisma.lead.create({
      data: {
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        description: description.trim(),
        serviceTypeId: serviceId,
      },
    });

    // ─── Step 5: Trigger allocation ───────────────────────────
    // Run the allocation engine — assigns exactly 3 providers
    // This runs inside its own DB transaction with row locking
    await allocateLead(lead.id, lead.serviceTypeId);
    console.log(`✅ Lead ${lead.id} created and allocated`);

    return NextResponse.json(
      {
        success: true,
        message: "Lead submitted successfully",
        leadId: lead.id,
      },
      { status: 201 }
    );

  } catch (error: unknown) {
    // ─── Handle duplicate submission ──────────────────────────
    // Prisma error P2002 = unique constraint violation
    // This means: same phone + same service already exists
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "You have already submitted a lead for this service with this phone number",
        },
        { status: 409 }
      );
    }

    // Any other unexpected error
    console.error("❌ Error creating lead:", error);
return NextResponse.json(
  { 
    error: "Something went wrong. Please try again.",
    detail: error instanceof Error ? error.message : String(error)
  },
  { status: 500 }
);
  }
}