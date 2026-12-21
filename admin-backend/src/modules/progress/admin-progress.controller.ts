import { Controller, Get, Inject, Param, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StaffRoleGuard } from "../admin/staff-role.guard";
import { AccessService } from "../management/access.service";
import { AdminProgressService } from "./admin-progress.service";

@ApiTags("admin progress")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StaffRoleGuard)
@Controller("api/v1/admin/classes")
export class AdminProgressController {
  constructor(
    @Inject(AdminProgressService)
    private readonly progress: AdminProgressService,
    @Inject(AccessService)
    private readonly access: AccessService,
  ) {}

  @Get(":classId/progress")
  @ApiOperation({
    summary: "Class learning progress (chapters completed and study minutes)",
  })
  async classProgress(
    @Req() req: AuthedRequest,
    @Param("classId") classId: string,
  ) {
    const staff = await this.access.classAccess(req.user!.sub, classId);
    return this.progress.classProgress(staff.schoolId, classId);
  }
}
