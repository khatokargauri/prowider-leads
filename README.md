# Prowider Mini Lead Distribution System
A real-time, high-performance lead distribution engine built using Next.js (App Router), TypeScript, Prisma v6, and Neon PostgreSQL. The system safely distributes incoming service leads to qualifying providers under extreme concurrency while strictly enforcing individual monthly quotas, mandatory business routing rules, and round-robin allocation fairness.
## Technical Architecture Overview
The application architecture balances strict validation rules, data consistency, and low-latency performance using modern database management techniques.
* **Database Layer:** Prisma ORM acting as the type-safe mapping layer connecting to a multi-tenant Neon Serverless PostgreSQL instance.
* **Locking Mechanism:** Heavy concurrent safety is achieved using raw SQL row-level locks via `SELECT ... FOR UPDATE` inside atomic transactions.
* **Idempotency Strategy:** Webhook protection via a unique indexing check on processed operational UUID payloads.
## Core System Mechanisms
### 1. Allocation Algorithm Execution Flow
When a user submits a request on the `/request-service` form, the allocation engine targets a precise payload distribution of exactly **3 providers per lead**:
* **Mandatory Rules Evaluation:** The system checks if any specific providers *must* receive leads for that service type. If a mandatory provider has remaining quota, they are assigned first.
* **Fallback Round-Robin Pool:** If there are fewer than 3 mandatory providers (or if a mandatory provider has exhausted their monthly quota), the remaining open slots are dynamically filled using a round-robin pool of standard providers eligible for that service.
### 2. High-Concurrency Safety (`SELECT FOR UPDATE`)
To prevent race conditions—such as two requests trying to update the exact same round-robin index or assigning a lead to a provider who has just hit their quota limit—the engine utilizes raw database transaction row-level locking.
* The application initiates a `prisma.$transaction`.
* It executes a raw `SELECT ... FOR UPDATE` on the target row in the `RoundRobinState` table. This instantly blocks any simultaneous incoming transaction from altering or reading that specific row state until the current execution finishes.
* **Performance Optimization:** Static reference data (like mandatory provider rules lists) is read outside the transaction block. This ensures that the exclusive lock is held for only a few milliseconds, avoiding transaction timeout errors (`Transaction already closed`) during highly intense, simultaneous traffic spikes.
### 3. Webhook Idempotency (`WebhookEvent` Table)
The system exposes a transactional webhook receiver route at `POST /api/webhook` to handle event-driven tasks like administrative quota resets. To prevent duplicate executions from network retries or multiple delivery attempts:
* Every incoming webhook payload is required to pass a unique `eventId`.
* The system checks the `WebhookEvent` table for that `eventId` first. If it exists, the database immediately responds with a `200 OK {"status": "already processed"}` and safely skips the data operation.
* If it does not exist, it runs atomically inside a transaction to create the `WebhookEvent` log row and clear or reset the respective providers' tracking fields back to 0.
## How to Run Locally
Follow these steps to get the development environment running on your local machine:
1. Clone the Repository:
   ```bash
   git clone <your-repository-url>
   cd prowider-leads
2. Install Dependencies:
   ```bash
   npm install
3. Configure Environment Variables:
   Create a .env file in the root directory and add your Neon connection string (make sure it includes the SSL parameter):
    ```bash
    DATABASE_URL="postgresql://username:password@your-neon-host/dbname?sslmode=require"
4. Run Database Migrations:
   Push the schema definitions to your live Neon database instance:
   ```bash
   npx prisma migrate dev --name init
5. Seed the Database:
   Populate the database tables with baseline services, providers, mandatory rules, and initial round-robin index pools:
   ```bash
   npx prisma db seed
6. Launch the Local Development Server:
   ```bash
   npm run dev
  Open http://localhost:3000 in your browser to interact with the application.
**Live Production Demo**
The system is deployed globally and available for review at:
https://prowider-leads-chi.vercel.app
   
