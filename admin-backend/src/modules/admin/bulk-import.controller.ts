import "@fastify/multipart";
import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import type { FastifyReply } from "fastify";
import { ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { AdminRoleGuard } from "./admin-role.guard";
import { StaffRoleGuard } from "./staff-role.guard";
import { MAX_BULK_FILE_BYTES } from "./bulk-import.parser";
import { BulkImportService } from "./bulk-import.service";
import {
  bulkImportOptionsSchema,
  bulkImportTemplateQuerySchema,
  type BulkImportTemplateQuery,
} from "./dto/bulk-import.schemas";

type ParsedMultipart = {
  fields: Record<string, string>;
  file: { buffer: Buffer; filename: string; mimetype: string };
};

@ApiTags("bulk-import")
@ApiBearerAuth()
@Controller("api/v1/admin/bulk-import")
@UseGuards(JwtAuthGuard, StaffRoleGuard, AdminRoleGuard)
export class BulkImportController {
  constructor(
    @Inject(BulkImportService) private readonly bulkImport: BulkImportService,
  ) {}

  private async readUpload(req: AuthedRequest): Promise<ParsedMultipart> {
    if (!req.isMultipart?.()) {
      throw new BadRequestException({
        error: "Expected multipart/form-data containing a CSV or Excel (.xlsx) file in the `file` field.",
      });
    }

    const fields: Record<string, string> = {};
    let file: ParsedMultipart["file"] | null = null;

    const parts = req.parts({
      limits: {
        files: 1,
        parts: 10,
        fields: 6,
        fieldSize: 4096,
        fileSize: MAX_BULK_FILE_BYTES,
      },
    });

    for await (const part of parts) {
      if (part.type === "file") {
        if (part.fieldname !== "file") {
          part.file.resume();
          continue;
        }
        const buffer = await part.toBuffer();
        if (part.file.truncated) {
          throw new BadRequestException({
            error: `File is too large. Maximum allowed size is ${MAX_BULK_FILE_BYTES / (1024 * 1024)} MB.`,
          });
        }
        file = {
          buffer,
          filename: part.filename || "upload.csv",
          mimetype: part.mimetype || "text/csv",
        };
      } else {
        fields[part.fieldname] =
          part.value === undefined ? "" : String(part.value);
      }
    }

    if (!file) {
      throw new BadRequestException({
        error: "Attach a .csv or .xlsx file in the `file` field.",
      });
    }

    return { fields, file };
  }

  @Get("template")
  @ApiOperation({
    summary: "Download a CSV or Excel (.xlsx) bulk import template",
  })
  @ApiZodQueries(bulkImportTemplateQuerySchema)
  async downloadTemplate(
    @Query(new ZodValidationPipe(bulkImportTemplateQuerySchema))
    query: BulkImportTemplateQuery,
    @Res() reply: FastifyReply,
  ) {
    const template = await this.bulkImport.generateTemplate(
      query.role,
      query.format,
    );
    return reply
      .header("Content-Type", template.contentType)
      .header(
        "Content-Disposition",
        `attachment; filename="${template.filename}"`,
      )
      .header("Cache-Control", "no-store")
      .send(template.buffer);
  }

  @Post("preview")
  @ApiOperation({
    summary: "Parse and validate a bulk CSV/Excel file without creating accounts",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["role", "file"],
      properties: {
        role: { type: "string", enum: ["STUDENT", "TEACHER"] },
        defaultPassword: { type: "string", example: "Welcome@123" },
        file: { type: "string", format: "binary" },
      },
    },
  })
  async preview(@Req() req: AuthedRequest) {
    const { fields, file } = await this.readUpload(req);
    const options = new ZodValidationPipe(bulkImportOptionsSchema).transform({
      role: fields.role?.trim().toUpperCase(),
      mode: fields.mode?.trim().toLowerCase() || "skip_invalid",
      defaultPassword: fields.defaultPassword,
    });
    return this.bulkImport.previewImport(req.user!.sub, options, file);
  }

  @Post("commit")
  @ApiOperation({
    summary: "Create student or teacher accounts in bulk from a CSV/Excel file",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["role", "file"],
      properties: {
        role: { type: "string", enum: ["STUDENT", "TEACHER"] },
        mode: {
          type: "string",
          enum: ["skip_invalid", "all_or_nothing"],
          default: "skip_invalid",
        },
        defaultPassword: { type: "string", example: "Welcome@123" },
        file: { type: "string", format: "binary" },
      },
    },
  })
  async commit(@Req() req: AuthedRequest) {
    const { fields, file } = await this.readUpload(req);
    const options = new ZodValidationPipe(bulkImportOptionsSchema).transform({
      role: fields.role?.trim().toUpperCase(),
      mode: fields.mode?.trim().toLowerCase() || "skip_invalid",
      defaultPassword: fields.defaultPassword,
    });
    return this.bulkImport.commitImport(req.user!.sub, options, file);
  }
}
