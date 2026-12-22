import { Transform } from "class-transformer";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateRoleDto {
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    @Transform(({ value }) => value.toUpperCase())
    name?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    description?: string;
}
