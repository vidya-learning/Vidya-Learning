import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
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
  organisationIdParamSchema,
  suggestShortNameQuerySchema,
  updateOrganisationSchema,
  type CreateOrganisationInput,
  type OrganisationIdParam,
  type SuggestShortNameQuery,
  type UpdateOrganisationInput,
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

  @Get("stats")
  stats() {
    return this.organisations.stats();
  }

  @Get("suggest-short-name")
  @ApiOperation({
    summary: "Suggest/check organisation short name",
    description:
      "Suggests an available org domain base (max 8 chars) or checks a requested one. Domain becomes <shortName>.org and is immutable.",
  })
  suggestShortName(
    @Query(new ZodValidationPipe(suggestShortNameQuerySchema))
    query: SuggestShortNameQuery
  ) {
    if (query.shortName?.trim()) {
      return this.organisations.checkShortName(query.shortName);
    }
    return this.organisations.suggestShortName(query.schoolName);
  }

  @Get(":id")
  @ApiOperation({
    summary: "Get organisation",
    description: "Returns one organisation by id.",
  })
  getById(
    @Param(new ZodValidationPipe(organisationIdParamSchema))
    params: OrganisationIdParam
  ) {
    return this.organisations.getById(params.id);
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({
    summary: "Create an organisation",
    description:
      "Creates a school/organisation record, assigns an internal org code (ORG000001), " +
      "and provisions the principal ADMIN login (principal@<orgDomain>) with a temporary password.",
  })
  @ApiZodBody(createOrganisationSchema)
  create(
    @Body(new ZodValidationPipe(createOrganisationSchema))
    body: CreateOrganisationInput
  ) {
    return this.organisations.create(body);
  }

  @Patch(":id")
  @ApiOperation({
    summary: "Update an organisation",
    description:
      "Updates organisation details. Org domain and principal login credentials are not changed by this endpoint.",
  })
  @ApiZodBody(updateOrganisationSchema)
  update(
    @Param(new ZodValidationPipe(organisationIdParamSchema))
    params: OrganisationIdParam,
    @Body(new ZodValidationPipe(updateOrganisationSchema))
    body: UpdateOrganisationInput
  ) {
    return this.organisations.update(params.id, body);
  }

  @Post(":id/deactivate")
  setActive(@Param("id") id: string, @Body() body: { active?: boolean }) {
    return this.organisations.setActive(id, body.active !== false);
  }

  @Post(":id/reset-principal-password")
  resetPrincipalPassword(@Param("id") id: string) {
    return this.organisations.resetPrincipalPassword(id);
  }
}
