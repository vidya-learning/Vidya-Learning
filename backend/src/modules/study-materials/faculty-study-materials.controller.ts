import "@fastify/multipart";
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StaffRoleGuard } from "../admin/staff-role.guard";
import { ApiPathParam, ApiZodBody, ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { maxPdfBytes } from "./pdf-storage";
import {
  facultyListMaterialsQuerySchema,
  facultyUpdateMaterialSchema,
  facultyUploadMaterialSchema,
  type FacultyListMaterialsQuery,
  type FacultyUpdateMaterialInput,
} from "./dto/study-materials.schemas";
import { StudyMaterialsService } from "./study-materials.service";
import { AccessService } from "../management/access.service";

const multipartValue = (
  fields: Record<string, unknown>,
  name: string
): string | undefined => {
  const part = fields[name];
  const first = Array.isArray(part) ? part[0] : part;
  if (!first || (first as { type?: string }).type !== "field") return undefined;
  const value = (first as { value?: unknown }).value;
  return value === undefined ? undefined : String(value);
};

@ApiTags("study materials - faculty")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StaffRoleGuard)
@Controller("api/v1/faculty")
export class FacultyStudyMaterialsController {
  constructor(
    @Inject(StudyMaterialsService) private readonly materials: StudyMaterialsService,
    @Inject(AccessService) private readonly access: AccessService
  ) {}

  @Get("classes")
  @ApiOperation({ summary: "Classes available for activities and material uploads" })
  listClasses(@Req() req: AuthedRequest) {
    return this.access.classes(req.user!.sub);
  }

  @Get("classes/:classId/subjects")
  @ApiOperation({ summary: "Subjects for a class" })
  @ApiPathParam("classId", { description: "Class id" })
  listSubjects(@Req() req: AuthedRequest, @Param("classId") classId: string) {
    return this.access.subjects(req.user!.sub, classId);
  }

  @Get("materials")
  @ApiOperation({ summary: "PDF study materials uploaded by your organisation" })
  @ApiZodQueries(facultyListMaterialsQuerySchema)
  list(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(facultyListMaterialsQuerySchema))
    query: FacultyListMaterialsQuery
  ) {
    return this.materials.listForStaff(req.user!.sub, query);
  }

  @Post("materials")
  @ApiOperation({
    summary: "Upload a PDF study material",
    description:
      "multipart/form-data. Send text fields BEFORE `file`: subject_id, title, description. " +
      "Only application/pdf (max 50 MB by default) is accepted.",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["subject_id", "title", "file"],
      properties: {
        subject_id: { type: "string", example: "c8-maths" },
        title: { type: "string", example: "Algebra practice sheets" },
        description: { type: "string", example: "Chapter 2 worksheets for weekend practice." },
        file: { type: "string", format: "binary" },
      },
    },
  })
  async upload(@Req() req: AuthedRequest) {
    if (!req.isMultipart?.()) {
      throw new BadRequestException({ error: "Expected multipart/form-data with a `file` field" });
    }

    // @fastify/busboy parses serially: fields must arrive before the file part.
    const file = await req.file({
      limits: {
        files: 1,
        parts: 10,
        fields: 6,
        fieldSize: 8192,
        fileSize: maxPdfBytes(),
      },
    });
    if (!file || file.fieldname !== "file") {
      file?.file.resume();
      throw new BadRequestException({ error: "Attach the PDF in the `file` field" });
    }

    const fields = file.fields as Record<string, unknown>;
    const input = new ZodValidationPipe(facultyUploadMaterialSchema).transform({
      subject_id: multipartValue(fields, "subject_id") ?? multipartValue(fields, "subjectId"),
      title: multipartValue(fields, "title"),
      description: multipartValue(fields, "description") ?? "",
    });

    return this.materials.createForStaff(req.user!.sub, input, {
      mimetype: file.mimetype,
      filename: file.filename,
      file: file.file,
    });
  }

  @Patch("materials/:id")
  @ApiOperation({ summary: "Update title, description, subject or active status" })
  @ApiPathParam("id", { description: "Material id" })
  @ApiZodBody(facultyUpdateMaterialSchema)
  update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(facultyUpdateMaterialSchema))
    body: FacultyUpdateMaterialInput
  ) {
    return this.materials.updateForStaff(req.user!.sub, id, body);
  }

  @Delete("materials/:id")
  @ApiOperation({ summary: "Delete an uploaded material and its physical PDF" })
  @ApiPathParam("id", { description: "Material id" })
  remove(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.materials.removeForStaff(req.user!.sub, id);
  }
}
