import { Injectable, OnModuleDestroy } from "@nestjs/common";
import * as grpc from "@grpc/grpc-js";
import {
  ADMIN_CONTENT_SERVICE,
  ADMIN_PROTO_PACKAGE,
  adminGrpcUrl,
  adminProtoPath,
} from "./grpc.config";
import { grpcCallOptions, serviceAuthMetadata } from "./grpc-client-metadata";
import { loadGrpcService } from "./grpc-loader";

export type AnnouncementGrpc = {
  id: string;
  title: string;
  body: string;
  category: string;
  audience: string;
  classId: string;
  className: string;
  pinned: boolean;
  createdAt: string;
  authorName: string;
};

type ListAnnouncementsRequest = { studentId: string };
type ListAnnouncementsResponse = { announcements?: AnnouncementGrpc[] };

type ContentClient = grpc.Client & {
  ListAnnouncements(
    request: ListAnnouncementsRequest,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: (
      error: grpc.ServiceError | null,
      response?: ListAnnouncementsResponse,
    ) => void,
  ): grpc.ClientUnaryCall;
};

/**
 * Student API -> Admin API client for published announcements. Reads flow over
 * gRPC so content ownership stays with the admin service.
 */
@Injectable()
export class AdminContentClient implements OnModuleDestroy {
  private readonly client: ContentClient;

  constructor() {
    const Ctor = loadGrpcService(
      adminProtoPath(),
      ADMIN_PROTO_PACKAGE,
      ADMIN_CONTENT_SERVICE,
    );
    this.client = new Ctor(
      adminGrpcUrl(),
      grpc.credentials.createInsecure(),
    ) as unknown as ContentClient;
  }

  listAnnouncements(
    studentId: string,
    deadlineMs = 2000,
  ): Promise<AnnouncementGrpc[]> {
    return new Promise((resolve, reject) => {
      this.client.ListAnnouncements(
        { studentId },
        serviceAuthMetadata(),
        grpcCallOptions(deadlineMs),
        (error, response) => {
          if (error) reject(error);
          else resolve(response?.announcements ?? []);
        },
      );
    });
  }

  onModuleDestroy(): void {
    this.client.close();
  }
}
