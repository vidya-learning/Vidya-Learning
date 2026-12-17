import { Controller, Inject, UseInterceptors } from "@nestjs/common";
import { GrpcMethod } from "@nestjs/microservices";
import { ProgressService } from "../modules/progress/progress.service";
import { STUDENT_PROGRESS_SERVICE } from "./grpc.config";
import { GrpcServiceAuthInterceptor } from "./grpc-auth.interceptor";

type GetClassProgressRequest = { schoolId?: string; classId?: string };

/**
 * Internal gRPC surface exposed by the student API. The admin API calls this
 * to read class learning progress; clients never hit it directly.
 */
@Controller()
@UseInterceptors(GrpcServiceAuthInterceptor)
export class StudentProgressGrpcController {
  constructor(
    @Inject(ProgressService) private readonly progress: ProgressService,
  ) {}

  @GrpcMethod(STUDENT_PROGRESS_SERVICE, "GetClassProgress")
  async getClassProgress(request: GetClassProgressRequest) {
    if (!request.schoolId || !request.classId) return { students: [] };
    const students = await this.progress.getClassProgress(
      request.schoolId,
      request.classId,
    );
    return { students };
  }
}
