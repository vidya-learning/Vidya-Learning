import { Module } from "@nestjs/common";
import { ProgressModule } from "../modules/progress/progress.module";
import { GrpcServiceAuthInterceptor } from "./grpc-auth.interceptor";
import { StudentProgressGrpcController } from "./student-progress.grpc.controller";

/** gRPC handlers hosted by the student API (port 50051 by default). */
@Module({
  imports: [ProgressModule],
  controllers: [StudentProgressGrpcController],
  providers: [GrpcServiceAuthInterceptor],
})
export class StudentGrpcModule {}
