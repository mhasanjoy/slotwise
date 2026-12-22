import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard.js";
import { CreateRoleDto } from "./dto/create-role.dto.js";
import { GetRolesQueryDto } from "./dto/get-roles-query.dto.js";
import { UpdateRoleDto } from "./dto/update-role.dto.js";
import { RoleService } from "./role.service.js";

@Controller("roles")
@UseGuards(JwtAuthGuard)
export class RoleController {
    constructor(private readonly roleService: RoleService) {}

    @Post()
    async create(@Body() dto: CreateRoleDto) {
        return this.roleService.create(dto);
    }

    @Get()
    async findAll(@Query() query: GetRolesQueryDto) {
        return this.roleService.findAll(query);
    }

    @Patch(":roleId")
    async update(
        @Param("roleId", ParseUUIDPipe) roleId: string,
        @Body() dto: UpdateRoleDto,
    ) {
        return this.roleService.update(roleId, dto);
    }

    @Delete(":roleId")
    async remove(@Param("roleId", ParseUUIDPipe) roleId: string) {
        return this.roleService.remove(roleId);
    }
}
