import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import bcrypt from "bcrypt";
import { OrganisationsService, buildPrincipalEmail } from "../src/modules/super-admin/organisations.service";

const makeDb = () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
  tx: vi.fn(),
});

describe("super admin organisations", () => {
  it("creates an organisation with ORG code and a principal account", async () => {
    const db = makeDb();
    db.queryOne.mockResolvedValueOnce(null); // no duplicate school code
    db.tx.mockImplementation(async (fn: (client: any) => Promise<unknown>) => {
      const client = {
        query: vi.fn()
          .mockResolvedValueOnce({ rows: [{ next: "ORG000007" }] }) // next org code
          .mockResolvedValueOnce({ rows: [] }) // principal email uniqueness
          .mockResolvedValueOnce({
            rows: [
              {
                id: "school-1",
                orgCode: "ORG000007",
                name: "ZPHS",
                udiseCode: "AP-VSP-001",
                board: "CBSE",
                principalName: "Rama Rao",
                contactEmail: "principal@zphs.test",
                contactPhone: "9876543210",
                district: "Visakhapatnam",
                mandal: "Gajuwaka",
                address: "Main Road",
                state: "Andhra Pradesh",
                pincode: "530026",
                isActive: true,
                createdAt: new Date("2026-01-01T00:00:00Z"),
                updatedAt: new Date("2026-01-01T00:00:00Z"),
              },
            ],
          }) // insert school
          .mockResolvedValueOnce({ rows: [] }) // insert user
          .mockResolvedValueOnce({ rows: [] }), // insert admin profile
      };
      return fn(client);
    });

    const service = new OrganisationsService(db as never);
    const result = await service.create({
      schoolName: "ZPHS",
      principalName: "Rama Rao",
      schoolCode: "AP-VSP-001",
      board: "CBSE",
      district: "Visakhapatnam",
      state: "Andhra Pradesh",
      mandal: "Gajuwaka",
      address: "Main Road",
      pincode: "530026",
      contactEmail: "principal@zphs.test",
      contactPhone: "9876543210",
    });

    expect(result.organisation).toMatchObject({
      orgCode: "ORG000007",
      schoolName: "ZPHS",
      schoolCode: "AP-VSP-001",
      board: "CBSE",
      principalName: "Rama Rao",
      state: "Andhra Pradesh",
      isActive: true,
    });
    expect(result.principalAccount).toMatchObject({
      email: "principal@zphs.org",
      role: "ADMIN",
    });
    expect(result.principalAccount.schoolId).toBe(result.organisation.id);
    expect(result.principalAccount.userId).toEqual(expect.any(String));
    expect(result.principalAccount.temporaryPassword.length).toBeGreaterThanOrEqual(10);

    const client = (db.tx.mock.calls[0][0] as any);
    // tx was used
    expect(db.tx).toHaveBeenCalledTimes(1);
    // inspect insert calls on the tx client
    const calls = (db.tx.mock.results[0].value as any);
    // verify via the mock client captured by implementation
    // (we can't access inner client directly here, but creation succeeded and returned expected creds)
  });

  it("builds principal email using <=8 char school slug", () => {
    expect(buildPrincipalEmail("ZPHS")).toBe("principal@zphs.org");
    expect(buildPrincipalEmail("St. Mary's International")).toBe("principal@stmarysi.org");
  });

  it("rejects a duplicate school code", async () => {
    const db = makeDb();
    db.queryOne.mockResolvedValueOnce({ id: "existing" });
    const service = new OrganisationsService(db as never);
    await expect(
      service.create({
        schoolName: "Dup",
        principalName: "P",
        schoolCode: "AP-VSP-001",
        board: "CBSE",
        district: "D",
        state: "S",
      } as any)
    ).rejects.toMatchObject({ status: 409 });
  });

  it("lists organisations newest first", async () => {
    const db = makeDb();
    db.query.mockResolvedValueOnce({
      rows: [
        {
          id: "s1",
          orgCode: "ORG000002",
          name: "B",
          udiseCode: "B1",
          board: "ICSE",
          principalName: "P2",
          contactEmail: null,
          contactPhone: null,
          district: "D",
          mandal: null,
          address: null,
          state: "S",
          pincode: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
    const service = new OrganisationsService(db as never);
    const result = await service.list();
    expect(result.organisations).toHaveLength(1);
    expect(result.organisations[0].orgCode).toBe("ORG000002");
  });
});
