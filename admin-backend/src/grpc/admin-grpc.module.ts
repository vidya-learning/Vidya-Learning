import { Module } from "@nestjs/common";
import { AnnouncementsCoreModule } from "../modules/announcements/announcements-core.module";
import { AdminContentGrpcController } from "./admin-content.grpc.controller";
import { GrpcServiceAuthInterceptor } from "./grpc-auth.interceptor";

/** gRPC handlers hosted by the admin API (port 50052 by default). */
@Module({
  imports: [AnnouncementsCoreModule],
  controllers: [AdminContentGrpcController],
  providers: [GrpcServiceAuthInterceptor],
})
export class AdminGrpcModule {}
