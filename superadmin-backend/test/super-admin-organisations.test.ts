import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { OrganisationsService, buildPrincipalEmail, buildOrgDomain } from "../src/modules/super-admin/organisations.service";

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
          .mockResolvedValueOnce({ rows: [] }) // organisation domain uniqueness
          .mockResolvedValueOnce({ rows: [] }) // principal email uniqueness
          .mockResolvedValueOnce({ rows: [{ next: "ORG000007" }] }) // next org code
          .mockResolvedValueOnce({
            rows: [
              {
                id: "school-1",
                orgCode: "ORG000007",
                orgDomain: "zphs.org",
                name: "ZPHS Gajuwaka",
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
      schoolName: "ZPHS Gajuwaka",
      shortName: "zphs",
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
      orgDomain: "zphs.org",
      schoolName: "ZPHS Gajuwaka",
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
    expect(db.tx).toHaveBeenCalledTimes(1);
  });

  it("builds principal email using <=8 char short name", () => {
    expect(buildPrincipalEmail(buildOrgDomain("zphs"))).toBe("principal@zphs.org");
    expect(buildPrincipalEmail(buildOrgDomain("StMarysX"))).toBe("principal@stmarysx.org");
  });

  it("rejects a duplicate school code", async () => {
    const db = makeDb();
    db.queryOne.mockResolvedValueOnce({ id: "existing" });
    const service = new OrganisationsService(db as never);
    await expect(
      service.create({
        schoolName: "Dup School",
        shortName: "dup",
        principalName: "P",
        schoolCode: "AP-VSP-001",
        board: "CBSE",
        district: "D",
        state: "S",
        mandal: "M",
        address: "Addr 1",
        pincode: "530001",
        contactEmail: "a@b.com",
        contactPhone: "9876543210",
      } as any)
    ).rejects.toMatchObject({ status: 409 });
  });

  it("suggests an available short name based on school name", async () => {
    const db = makeDb();
    db.queryOne
      .mockResolvedValueOnce({ id: "taken" }) // first suggestion taken
      .mockResolvedValueOnce(null); // second free
    const service = new OrganisationsService(db as never);
    const res = await service.suggestShortName("ZP High School");
    expect(res.available).toBe(true);
    expect(res.principalEmail).toBe(`principal@${res.shortName}.org`);
    expect(res.shortName.length).toBeLessThanOrEqual(8);
    expect(res.shortName).not.toBe("zphighsc"); // first was taken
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
