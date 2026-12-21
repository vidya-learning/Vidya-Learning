import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { Logger, ServiceUnavailableException } from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import { firstValueFrom, of } from "rxjs";
import { GrpcServiceAuthInterceptor } from "../src/grpc/grpc-auth.interceptor";
import {
  ADMIN_CONTENT_SERVICE,
  ADMIN_PROTO_PACKAGE,
  STUDENT_PROGRESS_SERVICE,
  STUDENT_PROTO_PACKAGE,
  adminProtoPath,
  contentGrpcMode,
  progressGrpcMode,
  studentProtoPath,
} from "../src/grpc/grpc.config";
import { loadGrpcService } from "../src/grpc/grpc-loader";
import { StudentProgressGrpcController } from "../src/grpc/student-progress.grpc.controller";
import { AdminContentGrpcController } from "../src/grpc/admin-content.grpc.controller";
import { AdminProgressService } from "../src/modules/progress/admin-progress.service";
import { StudentAnnouncementsService } from "../src/modules/announcements/student-announcements.service";

const grpcProgressRows = [
  { studentId: "s1", name: "Asha", chaptersCompleted: 4, minutesLearned: 90 },
];
const localProgressRows = [
  { studentId: "s1", name: "Asha", chaptersCompleted: 2, minutesLearned: 30 },
];

afterEach(() => {
  delete process.env.PROGRESS_GRPC_MODE;
  delete process.env.CONTENT_GRPC_MODE;
  delete process.env.GRPC_SERVICE_TOKEN;
  vi.restoreAllMocks();
});

describe("GrpcServiceAuthInterceptor", () => {
  const interceptor = new GrpcServiceAuthInterceptor();
  const contextWith = (headers: Record<string, string>) =>
    ({
      getType: () => "rpc",
      switchToRpc: () => ({
        getContext: () => ({
          get: (key: string) =>
            headers[key] ? [Buffer.from(headers[key])] : [],
        }),
      }),
    }) as never;
  const next = { handle: () => of("handled") } as never;

  it("allows calls when no service token is configured", async () => {
    await expect(
      firstValueFrom(interceptor.intercept(contextWith({}), next)),
    ).resolves.toBe("handled");
  });

  it("accepts a matching bearer token", async () => {
    process.env.GRPC_SERVICE_TOKEN = "internal-secret";
    await expect(
      firstValueFrom(
        interceptor.intercept(
          contextWith({ authorization: "Bearer internal-secret" }),
          next,
        ),
      ),
    ).resolves.toBe("handled");
  });

  it("accepts x-internal-token metadata", async () => {
    process.env.GRPC_SERVICE_TOKEN = "internal-secret";
    await expect(
      firstValueFrom(
        interceptor.intercept(
          contextWith({ "x-internal-token": "internal-secret" }),
          next,
        ),
      ),
    ).resolves.toBe("handled");
  });

  it("rejects missing or wrong credentials with UNAUTHENTICATED", () => {
    process.env.GRPC_SERVICE_TOKEN = "internal-secret";
    const cases: Record<string, string>[] = [
      {},
      { authorization: "Bearer wrong" },
    ];
    for (const headers of cases) {
      try {
        interceptor.intercept(contextWith(headers), next);
        expect.fail("expected RpcException");
      } catch (error) {
        expect(error).toBeInstanceOf(RpcException);
        expect((error as RpcException).getError()).toMatchObject({
          code: 16,
        });
      }
    }
  });
});

describe("gRPC contracts", () => {
  it("resolves both proto files in dev and build layouts", () => {
    expect(existsSync(studentProtoPath())).toBe(true);
    expect(existsSync(adminProtoPath())).toBe(true);
  });

  it("loads both service clients from the proto definitions", () => {
    const progress = loadGrpcService(
      studentProtoPath(),
      STUDENT_PROTO_PACKAGE,
      STUDENT_PROGRESS_SERVICE,
    );
    const content = loadGrpcService(
      adminProtoPath(),
      ADMIN_PROTO_PACKAGE,
      ADMIN_CONTENT_SERVICE,
    );
    expect(typeof progress).toBe("function");
    expect(typeof content).toBe("function");
  });

  it("returns an empty progress list when identifiers are missing", async () => {
    const service = { getClassProgress: vi.fn() };
    const controller = new StudentProgressGrpcController(service as never);
    await expect(controller.getClassProgress({})).resolves.toEqual({
      students: [],
    });
    expect(service.getClassProgress).not.toHaveBeenCalled();
  });

  it("delegates progress lookups to the student ProgressService", async () => {
    const service = {
      getClassProgress: vi.fn().mockResolvedValue(grpcProgressRows),
    };
    const controller = new StudentProgressGrpcController(service as never);
    await expect(
      controller.getClassProgress({ schoolId: "school-1", classId: "class-8" }),
    ).resolves.toEqual({ students: grpcProgressRows });
    expect(service.getClassProgress).toHaveBeenCalledWith("school-1", "class-8");
  });

  it("maps announcement records for the admin content service", async () => {
    const announcements = {
      listForStudent: vi.fn().mockResolvedValue([
        {
          id: "a1",
          title: "Exam",
          body: "Tomorrow",
          category: "exam",
          audience: "students",
          classId: null,
          className: null,
          pinned: true,
          createdAt: "2026-01-01T00:00:00.000Z",
          authorName: null,
          recipientCount: 20,
        },
      ]),
    };
    const controller = new AdminContentGrpcController(
      announcements as never,
    );
    await expect(
      controller.listAnnouncements({ studentId: "student-1" }),
    ).resolves.toEqual({
      announcements: [
        {
          id: "a1",
          title: "Exam",
          body: "Tomorrow",
          category: "exam",
          audience: "students",
          classId: "",
          className: "",
          pinned: true,
          createdAt: "2026-01-01T00:00:00.000Z",
          authorName: "",
        },
      ],
    });
  });
});

describe("gRPC mode configuration", () => {
  it("defaults to auto and honours explicit modes", () => {
    expect(progressGrpcMode()).toBe("auto");
    expect(contentGrpcMode()).toBe("auto");
    process.env.PROGRESS_GRPC_MODE = "GRPC";
    process.env.CONTENT_GRPC_MODE = "db";
    expect(progressGrpcMode()).toBe("grpc");
    expect(contentGrpcMode()).toBe("db");
    process.env.CONTENT_GRPC_MODE = "unknown";
    expect(contentGrpcMode()).toBe("auto");
  });
});

describe("AdminProgressService", () => {
  const build = () => {
    const local = {
      getClassProgress: vi.fn().mockResolvedValue(localProgressRows),
    };
    const client = { getClassProgress: vi.fn() };
    return {
      local,
      client,
      service: new AdminProgressService(local as never, client as never),
    };
  };

  it("uses the student gRPC service when available", async () => {
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { local, client, service } = build();
    client.getClassProgress.mockResolvedValue(grpcProgressRows);

    await expect(service.classProgress("school-1", "class-8")).resolves.toEqual(
      grpcProgressRows,
    );
    expect(client.getClassProgress).toHaveBeenCalledWith(
      "school-1",
      "class-8",
      expect.any(Number),
    );
    expect(local.getClassProgress).not.toHaveBeenCalled();
  });

  it("falls back to the shared database in auto mode", async () => {
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { local, client, service } = build();
    client.getClassProgress.mockRejectedValue(new Error("unavailable"));

    await expect(service.classProgress("school-1", "class-8")).resolves.toEqual(
      localProgressRows,
    );
    expect(local.getClassProgress).toHaveBeenCalledWith("school-1", "class-8");
  });

  it("fails with 503 in grpc mode when the peer is down", async () => {
    process.env.PROGRESS_GRPC_MODE = "grpc";
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const { local, client, service } = build();
    client.getClassProgress.mockRejectedValue(new Error("unavailable"));

    await expect(
      service.classProgress("school-1", "class-8"),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(local.getClassProgress).not.toHaveBeenCalled();
  });

  it("skips gRPC entirely in db mode", async () => {
    process.env.PROGRESS_GRPC_MODE = "db";
    const { local, client, service } = build();

    await expect(service.classProgress("school-1", "class-8")).resolves.toEqual(
      localProgressRows,
    );
    expect(client.getClassProgress).not.toHaveBeenCalled();
    expect(local.getClassProgress).toHaveBeenCalled();
  });
});

describe("StudentAnnouncementsService", () => {
  const build = () => {
    const announcements = {
      listForStudent: vi.fn().mockResolvedValue([
        {
          id: "local-1",
          title: "Local",
          body: "From DB",
          audience: "students",
          category: "general",
          classId: null,
          className: null,
          pinned: false,
          createdAt: "2026-01-01T00:00:00.000Z",
          authorName: "Principal",
        },
      ]),
    };
    const client = { listAnnouncements: vi.fn() };
    return {
      announcements,
      client,
      service: new StudentAnnouncementsService(
        announcements as never,
        client as never,
      ),
    };
  };

  it("maps announcements returned over gRPC", async () => {
    const { announcements, client, service } = build();
    client.listAnnouncements.mockResolvedValue([
      {
        id: "a1",
        title: "Holiday",
        body: "Friday",
        category: "holiday",
        audience: "all",
        classId: "",
        className: "",
        pinned: false,
        createdAt: "2026-01-02T00:00:00.000Z",
        authorName: "",
      },
    ]);

    await expect(service.list("student-1")).resolves.toEqual([
      {
        id: "a1",
        title: "Holiday",
        body: "Friday",
        category: "holiday",
        audience: "all",
        classId: null,
        className: null,
        pinned: false,
        createdAt: "2026-01-02T00:00:00.000Z",
        authorName: null,
        recipientCount: undefined,
      },
    ]);
    expect(announcements.listForStudent).not.toHaveBeenCalled();
  });

  it("falls back to the shared database in auto mode", async () => {
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { announcements, client, service } = build();
    client.listAnnouncements.mockRejectedValue(new Error("unavailable"));

    const rows = await service.list("student-1");
    expect(rows).toHaveLength(1);
    expect(announcements.listForStudent).toHaveBeenCalledWith("student-1");
  });

  it("fails with 503 in grpc mode when the admin service is down", async () => {
    process.env.CONTENT_GRPC_MODE = "grpc";
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const { announcements, client, service } = build();
    client.listAnnouncements.mockRejectedValue(new Error("unavailable"));

    await expect(service.list("student-1")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(announcements.listForStudent).not.toHaveBeenCalled();
  });
});
