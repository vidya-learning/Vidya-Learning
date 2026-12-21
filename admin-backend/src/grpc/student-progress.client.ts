import { Injectable, OnModuleDestroy } from "@nestjs/common";
import * as grpc from "@grpc/grpc-js";
import {
  STUDENT_PROGRESS_SERVICE,
  STUDENT_PROTO_PACKAGE,
  studentGrpcUrl,
  studentProtoPath,
} from "./grpc.config";
import { grpcCallOptions, serviceAuthMetadata } from "./grpc-client-metadata";
import { loadGrpcService } from "./grpc-loader";

export type StudentProgressGrpc = {
  studentId: string;
  name: string;
  chaptersCompleted: number;
  minutesLearned: number;
};

type GetClassProgressRequest = { schoolId: string; classId: string };
type GetClassProgressResponse = { students?: StudentProgressGrpc[] };

type ProgressClient = grpc.Client & {
  GetClassProgress(
    request: GetClassProgressRequest,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: (
      error: grpc.ServiceError | null,
      response?: GetClassProgressResponse,
    ) => void,
  ): grpc.ClientUnaryCall;
};

/**
 * Admin API -> Student API client for class progress. The student service owns
 * learning progress, so admin dashboards read it over gRPC.
 */
@Injectable()
export class StudentProgressClient implements OnModuleDestroy {
  private readonly client: ProgressClient;

  constructor() {
    const Ctor = loadGrpcService(
      studentProtoPath(),
      STUDENT_PROTO_PACKAGE,
      STUDENT_PROGRESS_SERVICE,
    );
    this.client = new Ctor(
      studentGrpcUrl(),
      grpc.credentials.createInsecure(),
    ) as unknown as ProgressClient;
  }

  getClassProgress(
    schoolId: string,
    classId: string,
    deadlineMs = 2000,
  ): Promise<StudentProgressGrpc[]> {
    return new Promise((resolve, reject) => {
      this.client.GetClassProgress(
        { schoolId, classId },
        serviceAuthMetadata(),
        grpcCallOptions(deadlineMs),
        (error, response) => {
          if (error) reject(error);
          else resolve(response?.students ?? []);
        },
      );
    });
  }

  onModuleDestroy(): void {
    this.client.close();
  }
}
