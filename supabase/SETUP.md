# Database setup and verification

The shared MedaNet project already has migrations 001–017. For local development follow the [README](../README.md). Only the project owner should use these setup steps, and only for a **new, empty demo project**.

## Installation order

Enable the Data API and automatic row security. Disable automatic access to new tables. Keep `medanet_private` outside exposed schemas. Enable email/password registration and disable anonymous sign-ins. Disabling email confirmation is appropriate only for the classroom demo.

Run each [migration](migrations/) once in numerical order as `postgres` in the SQL Editor. Run whole files and stop on error. The phase notes explain individual steps in this sequence. Do not repeat migrations after reading those notes.

1. **001–004** create the schema, constraints, signup trigger, grants and row policies.
2. **Optional demo data after 004.** Point a separate local client at the new project. Register seven fresh demo accounts as described in the [lending seed](seeds/001_demo_lending.sql). Verify each UUID, name and phone. Substitute UUIDs only in a private SQL Editor copy. Run that copy, then the [community seed](seeds/002_community.sql) and [seed checks](seeds/verification.sql). Never match real accounts by email.
3. **005–008** add the public catalog, availability, lending and archive operations. See [lending and inventory](PHASE_5.md).
4. **009–013** add contribution handling, private photos and consent. Before **014**, follow the [Vault and photo instructions](PHASE_6.md). Migration 014 creates the public copies bucket and scheduled synchronization job.
5. **015** adds [community actions](PHASE_7.md). **016** adds [manual partner reviews](PHASE_8.md). Refresh the app after a decision to reload partner access.
6. **017** updates missed pickup and recall handling. See [reservation rules](PHASE_5.md#state-and-permissions).

## Verification

Run the [read-only final audit](tests/final_audit.sql) as the owner after setup. INFO totals vary with activity. Investigate REVIEW rows individually. They do not authorize deletion. Photo synchronization may take a cycle to finish. The audit cannot verify browser sessions or successful downloads.

Use a disposable seeded database for workflow and regression scripts that simulate writes. Follow each script's prerequisites and rollback instructions. Keep live records, uploaded files and secrets out of source control.
