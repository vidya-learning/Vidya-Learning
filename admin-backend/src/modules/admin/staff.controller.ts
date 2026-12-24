import { Body, Controller, Inject, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ApiZodBody } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { AdminRoleGuard } from "./admin-role.guard";
import { StaffRoleGuard } from "./staff-role.guard";
import { StaffService } from "./staff.service";
import {
  bulkCreateAccountsSchema, createStudentSchema, createTeacherSchema, updateStaffProfileSchema,
  type BulkCreateAccountsInput,
  type CreateStudentInput, type CreateTeacherInput, type UpdateStaffProfileInput,
} from "./dto/staff.schemas";

@ApiTags("staff")
@ApiBearerAuth()
@Controller("api/v1/admin")
@UseGuards(JwtAuthGuard, StaffRoleGuard)
export class StaffController {
  constructor(@Inject(StaffService) private readonly staff: StaffService) {}

  @Post("students")
  @ApiZodBody(createStudentSchema)
  createStudent(@Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(createStudentSchema)) body: CreateStudentInput) {
    return this.staff.createStudent(req.user!.sub, body);
  }

  @Post("teachers")
  @UseGuards(AdminRoleGuard)
  @ApiZodBody(createTeacherSchema)
  createTeacher(@Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(createTeacherSchema)) body: CreateTeacherInput) {
    return this.staff.createTeacher(req.user!.sub, body);
  }

  @Post("accounts/bulk")
  @UseGuards(AdminRoleGuard)
  @ApiZodBody(bulkCreateAccountsSchema)
  bulkCreate(@Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(bulkCreateAccountsSchema)) body: BulkCreateAccountsInput) {
    return this.staff.bulkCreate(req.user!.sub, body);
  }

  @Patch("profile")
  @ApiZodBody(updateStaffProfileSchema)
  updateProfile(@Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(updateStaffProfileSchema)) body: UpdateStaffProfileInput) {
    return this.staff.updateProfile(req.user!.sub, body);
  }
}
