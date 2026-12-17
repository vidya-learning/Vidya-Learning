import { Module } from "@nestjs/common";
import { StudentProgressClientModule } from "../../grpc/student-progress-client.module";
import { AdminProgressController } from "./admin-progress.controller";
import { AdminProgressService } from "./admin-progress.service";
import { ProgressModule } from "./progress.module";

@Module({
  imports: [ProgressModule, StudentProgressClientModule],
  controllers: [AdminProgressController],
  providers: [AdminProgressService],
  exports: [AdminProgressService],
})
export class AdminProgressModule {}
