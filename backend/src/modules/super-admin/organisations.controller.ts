import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiZodBody } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard } from "../auth/jwt.guard";
import { SuperAdminRoleGuard } from "./super-admin-role.guard";
import { OrganisationsService } from "./organisations.service";
import {
  createOrganisationSchema,
  type CreateOrganisationInput,
} from "./dto/organisation.schemas";

/**
 * Platform organisation management under `/api/v1/super-admin/organisations`.
 * Only the Super Admin may create or list organisations.
 */
@ApiTags("super-admin-organisations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, SuperAdminRoleGuard)
@Controller("api/v1/super-admin/organisations")
export class OrganisationsController {
  constructor(
    @Inject(OrganisationsService)
    private readonly organisations: OrganisationsService
  ) {}

  @Get()
  @ApiOperation({
    summary: "List organisations",
    description: "Returns organisations (schools) managed by the platform.",
  })
  list() {
    return this.organisations.list();
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({
    summary: "Create an organisation",
    description:
      "Creates a school/organisation record and assigns an internal org code (ORG000001). " +
      "Does not create a principal login; the principal is provisioned separately.",
  })
  @ApiZodBody(createOrganisationSchema)
  create(
    @Body(new ZodValidationPipe(createOrganisationSchema))
    body: CreateOrganisationInput
  ) {
    return this.organisations.create(body);
  }
}
